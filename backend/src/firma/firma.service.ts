import { tipoDocumentoJson } from '../boletas/tipo-documento';
import {
  ConflictException,
  BadRequestException,
  GoneException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { Boleta } from '../boletas/boleta.entity';
import { BoletasService } from '../boletas/boletas.service';
import { PdfService } from '../pdf/pdf.service';
import { MailService } from '../mail/mail.service';
import { EventBusService } from '../events/event-bus.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { validarTokenPanel } from '../boletas/link-panel';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class FirmaService implements OnModuleInit {
  private procesandoCorreos = false;
  private timerCorreos?: ReturnType<typeof setInterval>;
  constructor(
    @InjectRepository(Boleta) private readonly repo: Repository<Boleta>,
    private readonly boletas: BoletasService,
    private readonly pdf: PdfService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly events: EventBusService,
    private readonly auditoria: AuditoriaService,
    private readonly settings: SettingsService,
  ) {}

  async onModuleInit() {
    if (process.env.LOCAL_READ_ONLY === 'true') return;
    await this.repo.query(`
      IF COL_LENGTH('dbo.boletas', 'correo_firmado_estado') IS NULL
        ALTER TABLE dbo.boletas ADD correo_firmado_estado varchar(20) NULL;
      IF COL_LENGTH('dbo.boletas', 'correo_firmado_intento') IS NULL
        ALTER TABLE dbo.boletas ADD correo_firmado_intento datetime2 NULL;
      IF COL_LENGTH('dbo.boletas', 'terminos_aceptados_en') IS NULL
        ALTER TABLE dbo.boletas ADD terminos_aceptados_en datetime2 NULL;
      IF COL_LENGTH('dbo.boletas', 'terminos_version') IS NULL
        ALTER TABLE dbo.boletas ADD terminos_version varchar(40) NULL;
    `);
    this.timerCorreos = setInterval(() => { void this.procesarCorreosPendientes(); }, 30000);
    this.timerCorreos.unref();
    void this.procesarCorreosPendientes();
  }

  private frontUrl(): string {
    return this.config.get<string>('FRONT_URL', 'http://localhost:3000');
  }

  private generarToken(): string {
    return randomBytes(24).toString('base64url');
  }

  private expirado(boleta: Boleta): boolean {
    if (boleta.estado === 'FIRMADA') return false;
    // Selección de fecha de expiración: si no hay firmaExpira, el fallback es fechaEmail + 72h.
    let fechaExp = boleta.firmaExpira ? boleta.firmaExpira.getTime() : null;
    if (!fechaExp && boleta.fechaEmail) {
      const horas = Number(
        this.config.get<string>('VALIDEZ_LINK_HORAS', '72') || '72',
      );
      fechaExp = new Date(boleta.fechaEmail).getTime() + horas * 3600000;
    }
    if (!fechaExp) return true; // no hay cómo evaluar → considerar vencido para seguridad
    return fechaExp <= Date.now();
  }

  private validarExpirado(boleta: Boleta) {
    if (this.expirado(boleta)) {
      throw new GoneException(
        'El enlace de firma ha expirado. Solicite un nuevo enlace a RR.HH.',
      );
    }
  }

  private async buscarPorEnlace(token: string): Promise<Boleta> {
    if (token.startsWith('panel.')) {
      const match = /^panel\.([1-9]\d*)\.[A-Za-z0-9_-]{43}$/.exec(token);
      const id = match ? Number(match[1]) : NaN;
      if (!Number.isSafeInteger(id)) throw new NotFoundException('El enlace de firma no es válido');
      const fila = await this.repo.findOne({ where: { id } });
      const boleta = fila && process.env.LOCAL_READ_ONLY === 'true' ? this.boletas.aplicarFirmaPrueba(fila) : fila;
      if (!boleta?.tokenVer || !validarTokenPanel(token, id, boleta.tokenVer)) {
        throw new NotFoundException('El enlace de firma no es válido');
      }
      if (boleta.estado === 'FIRMADA') throw new ConflictException('Esta boleta ya fue firmada');
      return boleta;
    }
    const fila = await this.repo.findOne({ where: { tokenFirma: token } });
    const boleta = fila && process.env.LOCAL_READ_ONLY === 'true' ? this.boletas.aplicarFirmaPrueba(fila) : fila;
    if (!boleta) throw new NotFoundException('El enlace de firma no es válido');
    this.validarExpirado(boleta);
    return boleta;
  }

  async infoFirma(
    token: string,
    actor?: { ip?: string | null; userAgent?: string | null },
  ) {
    const boleta = await this.buscarPorEnlace(token);

    if (actor) await this.auditoria.registrarFirmaEvento({
      boletaId: boleta.id,
      trabajadorId: boleta.trabajadorId,
      evento: 'enlace_abierto',
      tipoEnlace: token.startsWith('panel.') ? 'panel' : 'correo',
      ...actor,
    });

    return {
      boletaId: boleta.id,
      trabajador: this.boletas.nombreTrabajador(boleta),
      dni: this.boletas.dniTrabajador(boleta),
      periodo: boleta.periodo,
      anio: boleta.anio,
      mes: boleta.mes,
      estado: boleta.estado,
      yaFirmada: boleta.estado === 'FIRMADA',
      firmaExpira: token.startsWith('panel.') ? null : boleta.firmaExpira,
      detalle: this.boletas.leerDetalle(boleta),
    };
  }

  async registrarCasilla(
    token: string,
    marcada: boolean,
    actor: { ip?: string | null; userAgent?: string | null },
  ) {
    const boleta = await this.buscarPorEnlace(token);
    if (boleta.estado === 'FIRMADA') throw new ConflictException('Esta boleta ya fue firmada');
    await this.auditoria.registrarFirmaEvento({
      boletaId: boleta.id,
      trabajadorId: boleta.trabajadorId,
      evento: marcada ? 'casilla_marcada' : 'casilla_desmarcada',
      tipoEnlace: token.startsWith('panel.') ? 'panel' : 'correo',
      ...actor,
    });
    return { registrado: true };
  }

  async firmar(
    token: string,
    firma: string,
    actor?: { ip?: string | null; userAgent?: string | null },
    aceptaTerminos?: boolean,
  ) {
    if (aceptaTerminos !== true) {
      throw new BadRequestException('Debe aceptar los términos y condiciones para firmar');
    }
    const boleta = await this.buscarPorEnlace(token);

    if (boleta.estado === 'FIRMADA') {
      throw new ConflictException(
        'Esta boleta ya fue firmada. Solo puede firmarse una vez.',
      );
    }

    if (!/^data:image\/png;base64,/.test(firma)) {
      throw new NotFoundException('Firma inválida: debe ser una imagen PNG');
    }

    if (process.env.LOCAL_READ_ONLY === 'true') {
      if (!boleta.tokenVer) throw new BadRequestException('La boleta no tiene enlace de verificación');
      const prueba = this.boletas.registrarFirmaPrueba(boleta, firma);
      return {
        mensaje: 'Firma de prueba completada correctamente',
        pruebaLocal: true,
        trabajador: this.boletas.nombreTrabajador(prueba),
        periodo: prueba.periodo,
        fechaFirmado: prueba.fechaFirmado,
        urlVer: `${this.frontUrl()}/ver/${prueba.tokenVer}`,
      };
    }

    boleta.fechaFirmado = new Date();
    boleta.terminosAceptadosEn = boleta.fechaFirmado;
    boleta.terminosVersion = 'firma-electronica-v1';
    boleta.firmaPng = firma.replace(/^data:image\/png;base64,/, '');
    boleta.modificadoPor = boleta.trabajador.nombreCompleto;
    boleta.modificadoIp = actor?.ip ?? null;
    boleta.modificadoEn = new Date();

    const buffer = await this.pdf.generarBoleta(boleta, firma);
    const ruta = await this.pdf.guardarEnDisco(boleta, buffer);
    boleta.rutaPdf = ruta;
    boleta.estado = 'FIRMADA';
    boleta.correoFirmadoEstado = 'pendiente';
    boleta.correoFirmadoIntento = null;

    const nuevoTokenVer = this.generarToken();
    boleta.tokenVer = nuevoTokenVer;
    const guardada = await this.repo.save(boleta);

    try {
      await this.auditoria.registrarFirmaEvento({
        boletaId: guardada.id,
        trabajadorId: guardada.trabajadorId,
        evento: 'firma_registrada',
        tipoEnlace: token.startsWith('panel.') ? 'panel' : 'correo',
        ...actor,
      });
    } catch (error) {
      // La firma ya quedó guardada; nunca responder con un error que induzca a repetirla.
      console.error('No se pudo registrar el evento de auditoría de firma', error);
    }

    this.events.emit('boleta.firmada', {
      boletaId: guardada.id,
      periodo: guardada.periodo,
      anio: guardada.anio,
      mes: guardada.mes,
      trabajador: this.boletas.nombreTrabajador(guardada),
      fechaFirmado: guardada.fechaFirmado,
    });

    void this.auditoria.registrar({
      usuario: this.boletas.nombreTrabajador(guardada),
      ip: actor?.ip ?? null,
      userAgent: actor?.userAgent ?? null,
      accion: 'firma_boleta',
      entidad: 'boleta',
      entidadId: guardada.id,
      detalle: `Periodo ${guardada.periodo}; términos aceptados: ${guardada.terminosVersion}`,
    });

    // El estado pendiente se guardó con la firma y sobrevive a un reinicio.
    void this.procesarCorreosPendientes();

    return {
      mensaje: 'Boleta firmada correctamente',
      correoEstado: 'pendiente',
      trabajador: this.boletas.nombreTrabajador(boleta),
      periodo: boleta.periodo,
      fechaFirmado: guardada.fechaFirmado,
      rutaPdf: ruta,
      urlVer: `${this.frontUrl()}/ver/${nuevoTokenVer}`,
    };
  }

  async pdfFirma(token: string) {
    const boleta = await this.buscarPorEnlace(token);
    const buffer = await this.pdf.generarBoleta(boleta);
    const nombre = `${tipoDocumentoJson(boleta.detalleJson) === 'GRATIFICACION' ? 'gratificacion' : 'boleta'}-${boleta.periodo}-${this.boletas.dniTrabajador(boleta)}.pdf`;
    return { buffer, nombre };
  }

  private async procesarCorreosPendientes(): Promise<void> {
    if (this.procesandoCorreos) return;
    this.procesandoCorreos = true;
    try {
      for (let i = 0; i < 20; i++) {
        const reclamados: { id: number }[] = await this.repo.query(`
          ;WITH siguiente AS (
            SELECT TOP (1) id FROM dbo.boletas WITH (UPDLOCK, READPAST)
            WHERE estado = 'FIRMADA' AND (
              correo_firmado_estado = 'pendiente' OR
              (correo_firmado_estado = 'procesando' AND correo_firmado_intento < DATEADD(minute, -10, GETDATE()))
            ) AND (correo_firmado_intento IS NULL OR correo_firmado_intento < DATEADD(minute, -5, GETDATE()))
            ORDER BY id
          )
          UPDATE b SET correo_firmado_estado = 'procesando', correo_firmado_intento = GETDATE()
          OUTPUT INSERTED.id FROM dbo.boletas b INNER JOIN siguiente s ON s.id = b.id;
        `);
        if (!reclamados[0]) break;
        const boleta = await this.repo.findOne({ where: { id: reclamados[0].id } });
        if (boleta) await this.enviarCopiaFirmada(boleta);
      }
    } catch (err) {
      await this.auditoria.registrar({ accion: 'cola_correo_firmado_error', entidad: 'boleta', detalle: (err as Error).message });
    } finally {
      this.procesandoCorreos = false;
    }
  }

  private async enviarCopiaFirmada(boleta: Boleta): Promise<void> {
    try {
      const email = (boleta.trabajador.email || '').trim();
      if (!email || !this.mail.configurado()) throw new Error('Correo no disponible para el trabajador.');
      const dni = this.boletas.dniTrabajador(boleta);
      if (!/^\d{8}$/.test(dni)) throw new Error('El DNI registrado no es válido para proteger el PDF.');
      const buffer = await this.pdf.generarBoleta(boleta, `data:image/png;base64,${boleta.firmaPng}`);
      const pdfProtegido = await this.pdf.protegerConClave(buffer, dni);
      await this.mail.enviarBoletaFirmada({
        destinatario: email,
        nombreTrabajador: this.boletas.nombreTrabajador(boleta),
        nombres: boleta.trabajador?.nombres,
        periodo: boleta.periodo,
        tipo: tipoDocumentoJson(boleta.detalleJson),
        pdfBuffer: pdfProtegido,
      });
      await this.repo.update(boleta.id, { correoFirmadoEstado: 'enviado' });
    } catch (err) {
      await this.repo.update(boleta.id, { correoFirmadoEstado: 'pendiente' });
      await this.auditoria.registrar({
        usuario: this.boletas.nombreTrabajador(boleta),
        accion: 'correo_boleta_firmada_fallido', entidad: 'boleta', entidadId: boleta.id,
        detalle: (err as Error).message || 'No se pudo enviar el correo.',
      });
    }
  }

  /** Firma del representante solo para quien tiene un enlace de boleta válido. */
  async representantePorEnlaceFirma(token: string): Promise<Buffer> {
    let existe = false;
    const panel = /^panel\.([1-9]\d*)\.[A-Za-z0-9_-]{43}$/.exec(token);
    if (panel) {
      const id = Number(panel[1]);
      const fila = await this.repo.findOne({ where: { id } });
      existe = Boolean(fila?.tokenVer && validarTokenPanel(token, id, fila.tokenVer));
    } else if (token) {
      existe = (await this.repo.count({ where: { tokenFirma: token } })) > 0;
    }
    return this.leerRepresentante(existe);
  }

  async representantePorEnlaceVer(token: string): Promise<Buffer> {
    const existe = Boolean(token) && (await this.repo.count({ where: { tokenVer: token } })) > 0;
    return this.leerRepresentante(existe);
  }

  private async leerRepresentante(enlaceValido: boolean): Promise<Buffer> {
    if (!enlaceValido) throw new NotFoundException('El enlace no es válido');
    const buffer = await this.settings.leer();
    if (!buffer) throw new NotFoundException('No hay firma de representante cargada');
    return buffer;
  }

  async infoVer(token: string) {
    const fila = await this.repo.findOne({ where: { tokenVer: token } });
    const boleta = fila && process.env.LOCAL_READ_ONLY === 'true' ? this.boletas.aplicarFirmaPrueba(fila) : fila;
    if (!boleta) throw new NotFoundException('El enlace no es válido');
    if (boleta.estado !== 'FIRMADA') {
      throw new NotFoundException('El documento aún no ha sido firmado');
    }
    return {
      boletaId: boleta.id,
      trabajador: this.boletas.nombreTrabajador(boleta),
      dni: this.boletas.dniTrabajador(boleta),
      periodo: boleta.periodo,
      anio: boleta.anio,
      mes: boleta.mes,
      fechaFirmado: boleta.fechaFirmado,
      pruebaLocal: Boolean(boleta.firmaPrueba),
      detalle: this.boletas.leerDetalle(boleta),
      firma: boleta.firmaPng
        ? `data:image/png;base64,${boleta.firmaPng}`
        : null,
      urlPdf: `/firma/ver/${token}/pdf`,
    };
  }
}
