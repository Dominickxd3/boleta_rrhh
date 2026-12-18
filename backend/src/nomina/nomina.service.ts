import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuditoriaService, type ActorAuditoria } from '../auditoria/auditoria.service';
import { BoletasService } from '../boletas/boletas.service';
import { movimientoSueldoBasico } from '../boletas/dias-boleta';
import { TipoDocumento } from '../boletas/tipo-documento';
import { WorkersService } from '../workers/workers.service';

export interface ConceptoItem {
  concepto: string;
  monto: number;
  movim?: string;
}

export interface DetalleNomina {
  tipoDocumento?: TipoDocumento;
  correl?: string;
  fechaFinPeriodo?: string;
  empresa: string;
  ruc: string;
  direccion: string;
  remune: string;
  sdoBasico: number;
  sdoBasFam: number;
  totDias: number;
  totHoras: number;
  documento: string;
  dni: string;
  trabajadorNombre: string;
  situacion: string;
  fIngreso: string;
  fCese: string;
  regimenPensionario: string;
  cuspp: string;
  centroCostos: string;
  ocupacion: string;
  tipoTrabajador: string;
  condicion: string;
  otrosEmpRta5ta: string;
  periodoTexto: string;
  diasLaborados: string;
  jornadaOrdinaria: string;
  sobretiempo: string;
  diasLab: number;
  diasNL: number;
  diasSub: number;
  horasExtra: number;
  minutos: number;
  minutosSob: number;
  formaPago: string;
  categoria: string;
  periodoPlanilla: string;
  lugarFecha: string;
  representante: string;
  cargoRepresentante: string;
  ingresos: ConceptoItem[];
  descuentos: ConceptoItem[];
  aportesTrabajador: ConceptoItem[];
  aportes: ConceptoItem[];
  netoPagar: number;
}

export interface Periodo {
  tipo: TipoDocumento;
  id_periodo: number;
  emp_codigo: string;
  id_remune: number;
  rem_anomes: string;
  rem_correl: string;
  rem_fecini: string;
  rem_fecfin: string;
  st_anulado: string;
}

interface Fila {
  id_concep: number;
  id_traba: number;
  tra_nrodni: string;
  tra_apepat: string;
  tra_apemat: string;
  tra_nombre: string;
  ocu_descri: string;
  cc_descri: string;
  tip_descri: string;
  Stip: string;
  Est_Emple: string;
  reg_descri: string;
  reg_fecins: string;
  per_fecini: string;
  tra_nroafp: string;
  SdoBasico: number;
  SdoBasFam: number;
  DiaBasico: number;
  totDias: number;
  todDiasDMedi: number;
  totDiasFalta: number;
  totHoras: number;
  totHorasSob: number;
  totMinuto: number;
  totMinutoSob: number;
  rem_fecini: string;
  rem_fecfin: string;
  con_descri: string;
  Ingresos: number;
  Descuentos: number;
  Neto: number;
  Horas: number;
  emp_descri: string;
  emp_ruc: string;
  emp_dirfis: string;
  rem_descri: string;
}

@Injectable()
export class NominaService {
  private readonly logger = new Logger(NominaService.name);
  private colaNomina: Promise<unknown> = Promise.resolve();

  // La ETL comparte una tabla de trabajo: dos generaciones simultáneas pueden mezclar períodos.
  private enSerie<T>(operacion: () => Promise<T>): Promise<T> {
    const resultado = this.colaNomina.then(operacion);
    this.colaNomina = resultado.catch(() => undefined);
    return resultado;
  }

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly workers: WorkersService,
    private readonly boletas: BoletasService,
    private readonly config: ConfigService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private num(v: unknown): number {
    return Math.round((Number(v) || 0) * 100) / 100;
  }

  private txt(v: unknown): string {
    return v == null ? '' : String(v).trim();
  }

  /**
   * Ejecuta el SP local que materializa el periodo en NominaDetalle.
   * Materializa los conceptos del ERP vía linked server una vez por período.
   */
  async sincronizar(anomes: string, correl: string, actor?: ActorAuditoria) {
    return this.enSerie(() => this.sincronizarPeriodo(anomes, correl, actor));
  }

  private async sincronizarPeriodo(
    anomes: string,
    correl: string,
    actor?: ActorAuditoria,
  ) {
    const emp = this.config.get<string>('NOMINA_EMP_CODIGO', '003');
    const rem = Number(this.config.get<string>('NOMINA_ID_REMUNE', '1'));
    await this.dataSource.query(
      `EXEC dbo.usp_Nomina_Sincronizar @anomes=@0, @correl=@1, @emp_codigo=@2, @id_remune=@3`,
      [anomes, correl, emp, rem],
    );
    const filas = await this.dataSource.query(
      `SELECT COUNT(*) AS filas, COUNT(DISTINCT id_traba) AS trabajadores
       FROM dbo.NominaDetalle WHERE anomes=@0 AND correl=@1`,
      [anomes, correl],
    );
    const f = filas[0];
    this.logger.log(
      `Sincronizado ${anomes}/${correl}: ${f.filas} filas, ${f.trabajadores} trabajadores`,
    );
    await this.auditoria.registrar({
      usuario: actor?.usuario ?? null,
      ip: actor?.ip ?? null,
      userAgent: actor?.userAgent ?? null,
      accion: 'sincronizar_nomina',
      entidad: 'nomina',
      detalle: `Periodo ${anomes}/${correl}`,
    });
    return {
      periodo: `${anomes}/${correl}`,
      filas: Number(f.filas),
      trabajadores: Number(f.trabajadores),
    };
  }

  async getPeriodos(): Promise<Periodo[]> {
    const rows = await this.dataSource.query(
      `SELECT p.id_periodo, p.emp_codigo, p.id_remune, p.rem_anomes, p.rem_correl,
              p.rem_fecini, p.rem_fecfin, p.st_anulado,
              CASE WHEN EXISTS (SELECT 1 FROM [10.10.1.3,8670].[dbGP_2024_GP].[dbo].[RH001020] d
                WHERE d.id_periodo=p.id_periodo AND d.id_concep IN (19,20,37))
                THEN 'GRATIFICACION' ELSE 'MENSUAL' END AS tipo
       FROM [10.10.1.3,8670].[dbGP_2024_GP].[dbo].[MA002101] p
       WHERE p.emp_codigo=@0 AND p.id_remune=@1
       ORDER BY p.rem_anomes DESC, p.rem_correl DESC`,
      [this.config.get<string>('NOMINA_EMP_CODIGO', '003'), Number(this.config.get<string>('NOMINA_ID_REMUNE', '1'))],
    );
    return rows.map((r: Record<string, unknown>) => ({
      tipo: r.tipo === 'GRATIFICACION' ? 'GRATIFICACION' : 'MENSUAL',
      id_periodo: Number(r.id_periodo),
      emp_codigo: this.txt(r.emp_codigo),
      id_remune: Number(r.id_remune),
      rem_anomes: this.txt(r.rem_anomes),
      rem_correl: this.txt(r.rem_correl),
      rem_fecini: this.txt(r.rem_fecini),
      rem_fecfin: this.txt(r.rem_fecfin),
      st_anulado: this.txt(r.st_anulado),
    }));
  }

  /**
   * Tipo del periodo según el ERP, con la misma regla que el selector de periodos
   * (getPeriodos). No se usan los id_concep de las filas de la planilla: en el
   * reporte del ERP los códigos 19 y 20 son "SEGURO VIDA LEY" y aparecen en
   * planillas mensuales. Si el ERP no responde, se mira la descripción del concepto.
   */
  private async tipoDelPeriodo(anomes: string, correl: string, filas: Fila[]): Promise<TipoDocumento> {
    try {
      const r: { tipo: string }[] = await this.dataSource.query(
        `SELECT TOP 1 CASE WHEN EXISTS (SELECT 1 FROM [10.10.1.3,8670].[dbGP_2024_GP].[dbo].[RH001020] d
                  WHERE d.id_periodo=p.id_periodo AND d.id_concep IN (19,20,37))
                  THEN 'GRATIFICACION' ELSE 'MENSUAL' END AS tipo
         FROM [10.10.1.3,8670].[dbGP_2024_GP].[dbo].[MA002101] p
         WHERE p.emp_codigo=@0 AND p.id_remune=@1 AND p.rem_anomes=@2 AND p.rem_correl=@3`,
        [this.config.get<string>('NOMINA_EMP_CODIGO', '003'), Number(this.config.get<string>('NOMINA_ID_REMUNE', '1')), anomes, correl],
      );
      if (r[0]) return r[0].tipo === 'GRATIFICACION' ? 'GRATIFICACION' : 'MENSUAL';
    } catch (err) {
      this.logger.warn(`No se pudo leer el tipo del periodo ${anomes}/${correl} en el ERP: ${(err as Error).message}`);
    }
    return filas.some((f) => /^GRATIF/i.test(this.txt(f.con_descri))) ? 'GRATIFICACION' : 'MENSUAL';
  }

  async getEmpresa() {
    const rows = await this.dataSource.query(
      `SELECT TOP 1 emp_codigo, emp_descri, emp_ruc, emp_dirfis
       FROM dbo.NominaDetalle
       WHERE emp_codigo IS NOT NULL AND LTRIM(RTRIM(emp_codigo)) <> ''
       ORDER BY id DESC`,
    );
    if (!rows[0]) return null;
    return {
      codigo: this.txt(rows[0].emp_codigo),
      descripcion: this.txt(rows[0].emp_descri),
      ruc: this.txt(rows[0].emp_ruc),
      direccion: this.txt(rows[0].emp_dirfis),
    };
  }

  private async leerDetalleLocal(anomes: string, correl: string): Promise<Fila[]> {
    return this.dataSource.query(
      `SELECT id_concep, id_traba, tra_nrodni, tra_apepat, tra_apemat, tra_nombre, ocu_descri, cc_descri,
              tip_descri, Stip, Est_Emple, reg_descri, reg_fecins, per_fecini, tra_nroafp,
              SdoBasico, SdoBasFam, DiaBasico, totDias, todDiasDMedi, totDiasFalta,
              totHoras, totHorasSob, totMinuto, totMinutoSob, rem_fecini, rem_fecfin, con_descri, Horas,
              Ingresos, Descuentos, Neto, emp_descri, emp_ruc, emp_dirfis, rem_descri
       FROM dbo.NominaDetalle
       WHERE anomes=@0 AND correl=@1
       ORDER BY id_traba, id`,
      [anomes, correl],
    );
  }

  private agrupar(rows: Fila[]): Map<number, Fila[]> {
    const grupos = new Map<number, Fila[]>();
    for (const row of rows) {
      const id = Number(row.id_traba);
      if (!grupos.has(id)) grupos.set(id, []);
      grupos.get(id)!.push(row);
    }
    return grupos;
  }

  private f8(v: unknown): string {
    const s = this.txt(v);
    if (!/^\d{8}$/.test(s)) return '';
    return `${s.slice(6, 8)}/${s.slice(4, 6)}/${s.slice(0, 4)}`;
  }

  private fechaLetras(v: unknown): string {
    const s = this.txt(v);
    if (!/^\d{8}$/.test(s)) return '';
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre',
    ];
    const d = Number(s.slice(6, 8));
    const m = Number(s.slice(4, 6));
    const a = s.slice(0, 4);
    return `${d} de ${meses[m - 1] || ''} de ${a}`;
  }

  private fechaCorta(v: unknown): string {
    const s = this.txt(v);
    if (!/^\d{8}$/.test(s)) return '';
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre',
    ];
    return `${s.slice(6, 8)} ${meses[Number(s.slice(4, 6)) - 1] || ''} ${s.slice(0, 4)}`;
  }

  private movimDe(f: Fila, concepto: string, diasLaborados: number): string {
    const sueldo = movimientoSueldoBasico(concepto, diasLaborados);
    if (sueldo !== undefined) return sueldo;
    if (/INASISTENCIA|FALTA/i.test(concepto)) {
      return '';
    }
    // REMUNERACIÓN VACACIONAL: vacaciones siempre son días, no horas.
    if (/VACACIONAL|VACACION/i.test(concepto)) {
      const dias = Math.floor(this.num(f.Horas));
      return dias > 0 ? `${dias} DIAS` : '';
    }
    // JORNADA DIURNA y JORNADA NOCTURNA: horas
    if (/JORNADA\s+(DIURNA|NOCTURNA)/i.test(concepto)) {
      const horas = Math.floor(this.num(f.Horas));
      return horas > 0 ? `${horas} HORAS` : '';
    }
    const horas = this.num(f.Horas);
    if (horas > 0) {
      return `${Math.floor(horas)} HORAS`;
    }
    return '';
  }

  private buildDetalle(filas: Fila[]): DetalleNomina {
    const f0 = filas[0];
    const ingresos: ConceptoItem[] = [];
    const descuentos: ConceptoItem[] = [];
    const aportesTrabajador: ConceptoItem[] = [];
    const aportes: ConceptoItem[] = [];

    const totDias = this.num(f0.totDias);

    for (const f of filas) {
      const concepto = this.txt(f.con_descri);
      const ing = this.num(f.Ingresos);
      const desc = this.num(f.Descuentos);
      const neto = this.num(f.Neto);
      const movim = this.movimDe(f, concepto, totDias);
      const stip = this.txt(f.Stip);
      const item = { concepto, monto: ing, movim };
      if (stip.startsWith('01') && ing > 0) {
        ingresos.push(item);
      } else if (stip.startsWith('02') && desc > 0) {
        descuentos.push({ concepto, monto: desc, movim });
      } else if (stip.startsWith('03') && desc > 0) {
        aportesTrabajador.push({ concepto, monto: desc, movim });
      } else if (stip.startsWith('04') && neto > 0) {
        aportes.push({ concepto, monto: neto, movim });
      } else if (!stip) {
        if (ing > 0) ingresos.push(item);
        if (desc > 0) descuentos.push({ concepto, monto: desc, movim });
        if (neto > 0) aportes.push({ concepto, monto: neto, movim });
      }
    }

    const totalIngresos = ingresos.reduce((a, b) => a + b.monto, 0);
    const totalDescuentos =
      descuentos.reduce((a, b) => a + b.monto, 0) +
      aportesTrabajador.reduce((a, b) => a + b.monto, 0);
    const netoPagar = Math.round((totalIngresos - totalDescuentos) * 100) / 100;

    const remIni = this.txt(f0.rem_fecini);
    const remFin = this.txt(f0.rem_fecfin);
    const est = this.txt(f0.Est_Emple);

    return {
      empresa: this.txt(f0.emp_descri),
      ruc: this.txt(f0.emp_ruc),
      direccion: this.txt(f0.emp_dirfis),
      remune: this.txt(f0.rem_descri),
      sdoBasico: this.num(f0.SdoBasico),
      sdoBasFam: this.num(f0.SdoBasFam),
      totDias,
      totHoras: this.num(f0.totHoras),
      documento: `DNI ${this.txt(f0.tra_nrodni)}`,
      dni: this.txt(f0.tra_nrodni),
      trabajadorNombre: `${this.txt(f0.tra_apepat)} ${this.txt(f0.tra_apemat)} ${this.txt(f0.tra_nombre)}`.trim(),
      situacion: est === '0' ? 'ACTIVO' : est,
      fIngreso: this.f8(f0.per_fecini),
      fCese: '',
      regimenPensionario: this.txt(f0.reg_descri),
      cuspp: this.txt(f0.tra_nroafp),
      centroCostos: this.txt(f0.cc_descri),
      ocupacion: this.txt(f0.ocu_descri),
      tipoTrabajador: this.txt(f0.tip_descri),
      condicion: 'DOMICILIADO',
      otrosEmpRta5ta: 'NO TIENE',
      periodoTexto: `${remIni.slice(4, 6)}/${remIni.slice(0, 4)} - Del ${this.f8(remIni)} Al ${this.f8(remFin)}`,
      diasLaborados: `${this.num(f0.totDias)} / ${this.num(f0.totDiasFalta)} / ${this.num(f0.todDiasDMedi)}`,
      jornadaOrdinaria: `${this.num(f0.totHoras)} / ${this.num(f0.totMinuto)}`,
      sobretiempo: `${this.num(f0.totHorasSob)} / ${this.num(f0.totMinutoSob)}`,
      diasLab: this.num(f0.totDias),
      diasNL: Math.max(0, this.num(f0.totDiasFalta)),
      diasSub: this.num(f0.todDiasDMedi),
      horasExtra: this.num(f0.totHorasSob),
      minutos: this.num(f0.totMinuto),
      minutosSob: this.num(f0.totMinutoSob),
      formaPago: '',
      categoria: this.txt(f0.tip_descri).toUpperCase(),
      periodoPlanilla: `MES: ${remIni.slice(4, 6)} - ${remIni.slice(0, 4)} - Del ${this.fechaCorta(remIni)} al ${this.fechaCorta(remFin)}`,
      lugarFecha: `San Juan de Lurigancho, ${this.fechaLetras(remFin)}`,
      representante: 'EDUARDO G. DAMACEN ANGULO',
      cargoRepresentante: 'GERENTE GENERAL',
      ingresos,
      descuentos,
      aportesTrabajador,
      aportes,
      netoPagar,
    };
  }

  async getBoletas(anomes: string, correl: string) {    const rows = await this.leerDetalleLocal(anomes, correl);
    const grupos = this.agrupar(rows);
    const trabajadores: Record<string, unknown>[] = [];
    for (const [, filas] of grupos) {
      const f0 = filas[0];
      const detalle = this.buildDetalle(filas);
      trabajadores.push({
        idTraba: Number(f0.id_traba),
        dni: this.txt(f0.tra_nrodni),
        nombre: `${this.txt(f0.tra_apepat)} ${this.txt(f0.tra_apemat)} ${this.txt(f0.tra_nombre)}`,
        cargo: this.txt(f0.ocu_descri),
        ccDescri: this.txt(f0.cc_descri),
        sdoBasico: detalle.sdoBasico,
        sdoBasFam: detalle.sdoBasFam,
        totDias: detalle.totDias,
        totHoras: detalle.totHoras,
        ingresosTotal: detalle.ingresos.reduce((a, b) => a + b.monto, 0),
        descuentosTotal: detalle.descuentos.reduce((a, b) => a + b.monto, 0),
        netoPagar: detalle.netoPagar,
      });
    }
    return {
      periodo: `${anomes}/${correl}`,
      empresa: this.txt(rows[0]?.emp_descri ?? ''),
      total: trabajadores.length,
      trabajadores,
    };
  }

  async importar(anomes: string, correl: string, actor?: ActorAuditoria) {
    return this.enSerie(() => this.importarPeriodo(anomes, correl, actor));
  }

  private async importarPeriodo(
    anomes: string,
    correl: string,
    actor?: ActorAuditoria,
  ) {
    const rows = await this.leerDetalleLocal(anomes, correl);
    const grupos = this.agrupar(rows);
    const tipo = await this.tipoDelPeriodo(anomes, correl, rows);

    // Pre-cargar trabajadores existentes (evita una consulta por grupo)
    const trabajadoresExistentes = await this.workers.findAll();
    const porDni = new Map(
      trabajadoresExistentes.map((w) => [w.dni, w]),
    );

    let trabajadoresCreados = 0;
    let boletasGeneradas = 0;
    let boletasOmitidas = 0;
    const boletas: object[] = [];

    const procesarGrupo = async (filas: Fila[]) => {
      const f0 = filas[0];
      const dni = this.txt(f0.tra_nrodni);
      const area = this.txt(f0.cc_descri);

      // La importación de boletas es INDEPENDIENTE de la sincronización de
      // trabajadores: solo crea el trabajador si realmente no existe (INSERT),
      // pero NUNCA modifica el área/cargo/estado de trabajadores ya registrados.
      let worker = porDni.get(dni);
      if (!worker) {
        worker = await this.workers.create({
          dni,
          nombres: this.txt(f0.tra_nombre),
          apellidoPaterno: this.txt(f0.tra_apepat),
          apellidoMaterno: this.txt(f0.tra_apemat),
          area: area || undefined,
          // Quien solo aparece en una planilla (p. ej. un ex-trabajador de un
          // periodo antiguo) no entra al panel Trabajadores: ese panel lo define
          // "Sincronizar con el ERP", que activa al personal vigente.
          activo: false,
        });
        porDni.set(dni, worker);
        trabajadoresCreados++;
      }

      const boleta = await this.boletas.crearDesdeNomina(
        worker.id,
        anomes,
        { ...this.buildDetalle(filas), tipoDocumento: tipo, correl, fechaFinPeriodo: this.txt(f0.rem_fecfin) },
        actor,
      );
      if (boleta) {
        boletas.push(boleta);
        boletasGeneradas++;
      } else {
        boletasOmitidas++;
      }
    };

    // Procesar en paralelo con concurrencia limitada
    const gruposArr = Array.from(grupos.values());
    const CONCURRENCIA = 10;
    let indice = 0;
    const cola = Array.from(
      { length: Math.min(CONCURRENCIA, gruposArr.length) },
      async () => {
        while (indice < gruposArr.length) {
          const filas = gruposArr[indice++];
          await procesarGrupo(filas);
        }
      },
    );
    await Promise.all(cola);

    this.logger.log(
      `Importación ${anomes}/${correl}: ${grupos.size} trabajadores, ${boletasGeneradas} boletas nuevas, ${boletasOmitidas} omitidas, ${trabajadoresCreados} trabajadores creados`,
    );

    await this.auditoria.registrar({
      usuario: actor?.usuario ?? null,
      ip: actor?.ip ?? null,
      userAgent: actor?.userAgent ?? null,
      accion: 'importar_nomina',
      entidad: 'nomina',
      detalle: `Periodo ${anomes}/${correl}: ${boletasGeneradas} boletas nuevas`,
    });

    return {
      periodo: `${anomes}/${correl}`,
      trabajadores: grupos.size,
      trabajadoresCreados,
      boletasGeneradas,
      boletasOmitidas,
      boletas,
    };
  }

  /** Genera las boletas de un periodo en un solo paso: sincroniza (lectura ERP) e importa. */
  async generar(
    anomes: string,
    correl: string,
    actor?: ActorAuditoria,
  ) {
    return this.enSerie(async () => {
      const sincronizado = await this.sincronizarPeriodo(anomes, correl, actor);
      const importado = await this.importarPeriodo(anomes, correl, actor);
      await this.auditoria.registrar({
        usuario: actor?.usuario ?? null,
        ip: actor?.ip ?? null,
        userAgent: actor?.userAgent ?? null,
        accion: 'generar_boletas',
        entidad: 'nomina',
        detalle: `Periodo ${anomes}/${correl}: ${importado.boletasGeneradas} boletas generadas`,
      });
      return { ...importado, sincronizado };
    });
  }
}
