import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Auditoria } from './auditoria.entity';
import { FirmaEvento } from './firma-evento.entity';
import { Worker } from '../workers/worker.entity';

export interface RegistrarAuditoriaParams {
  usuario?: string | null;
  accion: string;
  entidad?: string | null;
  entidadId?: number | null;
  detalle?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}

export interface ActorAuditoria {
  usuario?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditoriaService implements OnModuleInit {
  constructor(
    @InjectRepository(Auditoria) private readonly repo: Repository<Auditoria>,
    @InjectRepository(FirmaEvento) private readonly firmaEventos: Repository<FirmaEvento>,
    @InjectRepository(Worker) private readonly trabajadores: Repository<Worker>,
  ) {}

  async onModuleInit() {
    if (process.env.LOCAL_READ_ONLY === 'true') return;
    await this.firmaEventos.query(`
      IF OBJECT_ID('dbo.firma_eventos', 'U') IS NULL
      BEGIN
        CREATE TABLE dbo.firma_eventos (
          id int IDENTITY(1,1) NOT NULL PRIMARY KEY,
          boleta_id int NOT NULL,
          trabajador_id int NOT NULL,
          evento varchar(30) NOT NULL,
          tipo_enlace varchar(10) NOT NULL,
          ip nvarchar(50) NULL,
          user_agent nvarchar(300) NULL,
          fecha datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
        );
      END;
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_firma_eventos_boleta_fecha' AND object_id = OBJECT_ID('dbo.firma_eventos'))
        CREATE INDEX IX_firma_eventos_boleta_fecha ON dbo.firma_eventos (boleta_id, fecha DESC);
    `);
  }

  async registrarFirmaEvento(datos: {
    boletaId: number;
    trabajadorId: number;
    evento: 'enlace_abierto' | 'casilla_marcada' | 'casilla_desmarcada' | 'firma_registrada';
    tipoEnlace: 'correo' | 'panel';
    ip?: string | null;
    userAgent?: string | null;
  }): Promise<void> {
    if (process.env.LOCAL_READ_ONLY === 'true') return;
    await this.firmaEventos.save(this.firmaEventos.create({
      ...datos,
      ip: datos.ip?.slice(0, 50) ?? null,
      userAgent: datos.userAgent?.slice(0, 300) ?? null,
    }));
  }

  async listarFirmaEventos(filtros: { periodo?: string; dni?: string; limite?: number }) {
    const solicitado = Number.isFinite(filtros.limite) ? filtros.limite! : 200;
    const limite = Math.min(1000, Math.max(1, Math.floor(solicitado)));
    const qb = this.firmaEventos.createQueryBuilder('e')
      .innerJoin('boletas', 'b', 'b.id = e.boleta_id')
      .innerJoin('trabajadores', 't', 't.id = e.trabajador_id')
      .select('e.id', 'id')
      .addSelect('e.boleta_id', 'boletaId')
      .addSelect('e.evento', 'evento')
      .addSelect('e.tipo_enlace', 'tipoEnlace')
      .addSelect('e.fecha', 'fecha')
      .addSelect('e.ip', 'ip')
      .addSelect('e.user_agent', 'userAgent')
      .addSelect('b.periodo', 'periodo')
      .addSelect('b.estado', 'estadoBoleta')
      .addSelect('b.fecha_firmado', 'fechaFirmado')
      .addSelect('b.terminos_aceptados_en', 'terminosAceptadosEn')
      .addSelect('b.terminos_version', 'terminosVersion')
      .addSelect('t.dni', 'dni')
      .addSelect('t.nombres', 'nombres')
      .addSelect('t.apellido_paterno', 'apellidoPaterno')
      .addSelect('t.apellido_materno', 'apellidoMaterno')
      .orderBy('e.fecha', 'DESC')
      .addOrderBy('e.id', 'DESC')
      .take(limite);
    if (filtros.periodo) qb.andWhere('b.periodo = :periodo', { periodo: filtros.periodo });
    if (filtros.dni) qb.andWhere('t.dni = :dni', { dni: filtros.dni });
    return qb.getRawMany();
  }

  async periodosFirmas(): Promise<string[]> {
    const rows: { periodo: string }[] = await this.trabajadores.query(
      'SELECT DISTINCT periodo FROM dbo.boletas ORDER BY periodo DESC',
    );
    return rows.map((row) => row.periodo);
  }

  async resumenFirmas(periodo: string, busqueda = '') {
    const buscar = `%${busqueda.trim().replace(/[\[\]%_]/g, '')}%`;
    return this.trabajadores.query(`
      SELECT t.id AS trabajadorId, t.dni, t.nombres,
        t.apellido_paterno AS apellidoPaterno,
        t.apellido_materno AS apellidoMaterno,
        t.activo, b.id AS boletaId, b.periodo,
        b.estado AS estadoBoleta, b.fecha_firmado AS fechaFirmado,
        b.terminos_aceptados_en AS terminosAceptadosEn,
        b.terminos_version AS terminosVersion,
        acceso.fecha AS ultimoAcceso, acceso.ip AS ultimaIp,
        acceso.tipo_enlace AS tipoEnlace,
        firma_auditada.ip AS ipFirma,
        firma_auditada.fecha AS fechaFirmaAuditada,
        casilla.fecha AS ultimaCasillaEn, casilla.evento AS ultimaCasilla,
        ISNULL(conteo.accesos, 0) AS accesos
      FROM dbo.trabajadores t
      LEFT JOIN dbo.boletas b ON b.trabajador_id = t.id AND b.periodo = @0
      OUTER APPLY (
        SELECT TOP (1) e.fecha, e.ip, e.tipo_enlace
        FROM dbo.firma_eventos e
        WHERE e.boleta_id = b.id AND e.evento = 'enlace_abierto'
        ORDER BY e.fecha DESC, e.id DESC
      ) acceso
      OUTER APPLY (
        SELECT TOP (1) a.ip, a.fecha
        FROM dbo.auditoria a
        WHERE a.entidad = 'boleta' AND a.entidad_id = b.id
          AND a.accion = 'firma_boleta'
        ORDER BY a.fecha DESC, a.id DESC
      ) firma_auditada
      OUTER APPLY (
        SELECT TOP (1) e.fecha, e.evento
        FROM dbo.firma_eventos e
        WHERE e.boleta_id = b.id AND e.evento IN ('casilla_marcada', 'casilla_desmarcada')
        ORDER BY e.fecha DESC, e.id DESC
      ) casilla
      OUTER APPLY (
        SELECT COUNT(*) AS accesos FROM dbo.firma_eventos e
        WHERE e.boleta_id = b.id AND e.evento = 'enlace_abierto'
      ) conteo
      WHERE @1 = '%%' OR t.dni LIKE @1 OR
        CONCAT(t.apellido_paterno, ' ', t.apellido_materno, ' ', t.nombres) LIKE @1
      ORDER BY t.apellido_paterno, t.apellido_materno, t.nombres, b.id
    `, [periodo, buscar]);
  }

  async registrar(params: RegistrarAuditoriaParams): Promise<void> {
    if (process.env.LOCAL_READ_ONLY === 'true') return;
    try {
      const registro = this.repo.create({
        usuario: params.usuario ?? null,
        accion: params.accion,
        entidad: params.entidad ?? null,
        entidadId: params.entidadId ?? null,
        detalle: params.detalle ?? null,
        ip: params.ip ?? null,
        userAgent: params.userAgent ?? null,
      });
      await this.repo.save(registro);
    } catch {
      /* la auditoría nunca debe romper el flujo */
    }
  }

  async listar(filtros: {
    entidad?: string | null;
    entidadId?: number | null;
    limite?: number;
  }): Promise<Auditoria[]> {
    const qb = this.repo
      .createQueryBuilder('a')
      .orderBy('a.fecha', 'DESC');
    if (filtros.entidad) {
      qb.andWhere('a.entidad = :entidad', { entidad: filtros.entidad });
    }
    if (filtros.entidadId != null) {
      qb.andWhere('a.entidad_id = :id', { id: filtros.entidadId });
    }
    if (filtros.limite) {
      qb.take(filtros.limite);
    }
    return qb.getMany();
  }

  async resumenDispositivos() {
    const rows: { usuario: string; userAgent: string }[] =
      await this.repo
        .createQueryBuilder('a')
        .select('a.usuario', 'usuario')
        .addSelect('a.user_agent', 'userAgent')
        .where("a.accion IN ('login','login_fallido')")
        .andWhere('a.user_agent IS NOT NULL')
        .getRawMany();

    const esMovil = (ua: string) =>
      /Mobi|Android|iPhone|iPad|iPod/i.test(ua || '');
    const resumen: {
      total: number;
      moviles: number;
      escritorios: number;
      porUsuario: Record<
        string,
        { total: number; moviles: number; escritorios: number }
      >;
    } = { total: rows.length, moviles: 0, escritorios: 0, porUsuario: {} };

    for (const r of rows) {
      const m = esMovil(String(r.userAgent || ''));
      const u = r.usuario || 'desconocido';
      resumen.moviles += m ? 1 : 0;
      resumen.escritorios += m ? 0 : 1;
      resumen.porUsuario[u] ??= { total: 0, moviles: 0, escritorios: 0 };
      resumen.porUsuario[u].total++;
      if (m) {
        resumen.porUsuario[u].moviles++;
      } else {
        resumen.porUsuario[u].escritorios++;
      }
    }
    return resumen;
  }
}
