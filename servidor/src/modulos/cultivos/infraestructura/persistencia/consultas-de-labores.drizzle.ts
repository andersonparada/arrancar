import { and, asc, desc, eq, gte, inArray, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { CamposRecientesDto, FiltrosDeLabores, LaborDto } from '../../aplicacion/dto/labor.dto.js';
import type { ConsultasDeLabores } from '../../aplicacion/puertos/labores.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { avisosDeLabor } from '../../dominio/avisos-de-labor.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { labores } from './labores.tablas.js';
import { porcentajesDelPresupuesto } from './porcentajes-del-presupuesto.drizzle.js';
import { rubros } from './rubros.tablas.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';
import { trabajadoresDeLabor } from './trabajadores-de-labor.tablas.js';

const COLUMNAS = {
  labor: labores,
  cicloCodigo: ciclos.codigo,
  parcelaCodigo: parcelas.codigo,
  tipoDeLaborNombre: tiposDeLabor.nombre,
  rubroNombre: rubros.nombre,
};

type FilaDeLabor = {
  labor: typeof labores.$inferSelect;
  cicloCodigo: string;
  parcelaCodigo: string | null;
  tipoDeLaborNombre: string;
  rubroNombre: string;
};

const HACE_30_DIAS = sql`now() - interval '30 days'`;

function condiciones(filtros: FiltrosDeLabores): SQL[] {
  const lista: SQL[] = [];
  if (filtros.cicloId) lista.push(eq(labores.cicloId, filtros.cicloId));
  if (filtros.localidadId) lista.push(eq(labores.localidadId, filtros.localidadId));
  if (filtros.tipoDeLaborId) lista.push(eq(labores.tipoDeLaborId, filtros.tipoDeLaborId));
  if (filtros.desde) lista.push(gte(labores.fecha, filtros.desde));
  if (filtros.hasta) lista.push(sql`${labores.fecha} <= ${filtros.hasta}`);
  if (filtros.incluirAnuladas === false) lista.push(eq(labores.estado, 'vigente'));
  return lista;
}

/** Un trabajador del detalle tal como lo ve quien tiene `costos.ver`. */
function trabajadorADto(fila: typeof trabajadoresDeLabor.$inferSelect) {
  const { empresaId, laborId, localidadId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...datos } = fila;
  const { vigente: _, ...visibles } = datos;
  return visibles;
}

const SIN_DINERO = {
  tarifa: null,
  costoDeJornales: null,
  bonificacionDiaria: null,
  factorDePrestaciones: null,
  factorDeCuotasPatronales: null,
  prestaciones: null,
  cuotasPatronales: null,
  cargaLaboral: null,
};

/** El dinero y los factores de la labor, tal como están guardados (el caso de uso los recorta si no hay `costos.ver`). */
function dineroDe(l: typeof labores.$inferSelect) {
  // Lo anotado en «El día de la cuadrilla» lo paga Planilla: aquí no hay cifras, ni siquiera en cero.
  if (l.origenDeJornales === 'planilla') return SIN_DINERO;
  return {
    tarifa: l.tarifa,
    costoDeJornales: l.costoDeJornales,
    bonificacionDiaria: l.bonificacionDiaria,
    factorDePrestaciones: l.factorDePrestaciones,
    factorDeCuotasPatronales: l.factorDeCuotasPatronales,
    prestaciones: l.prestaciones,
    cuotasPatronales: l.cuotasPatronales,
    cargaLaboral: l.cargaLaboral,
  };
}

/** Los avisos que se pueden saber de lo guardado; el del salario mínimo es de la configuración de hoy y solo lo da el registro. */
function avisosDe(l: typeof labores.$inferSelect) {
  if (l.origenDeJornales === 'planilla') return [];
  return avisosDeLabor({
    medios: aCentavos(l.jornales) / 50,
    mediosConIgss: aCentavos(l.jornalesConIgss) / 50,
    factorDePrestaciones: aCentavos(l.factorDePrestaciones),
    baseCentavos: Math.max(aCentavos(l.tarifa ?? '0') - aCentavos(l.bonificacionDiaria), 0),
    salarioMinimoCentavos: null,
  });
}

/** Cuándo, dónde y qué se trabajó. */
function datosDeLaborDe(l: typeof labores.$inferSelect) {
  return {
    id: l.id,
    anio: l.anio,
    numero: l.numero,
    cicloId: l.cicloId,
    localidadId: l.localidadId,
    parcelaId: l.parcelaId,
    fecha: l.fecha,
    tipoDeLaborId: l.tipoDeLaborId,
    rubroId: l.rubroId,
    jornales: l.jornales,
    jornalesConIgss: l.jornalesConIgss,
    activoFijoId: l.activoFijoId,
    horasDeMaquina: l.horasDeMaquina,
    areaTrabajadaM2: l.areaTrabajadaM2,
    observaciones: l.observaciones,
    estado: l.estado,
    fechaDeAnulacion: l.fechaDeAnulacion,
    motivoDeAnulacion: l.motivoDeAnulacion,
    origenDeJornales: l.origenDeJornales,
    unidad: l.unidad,
    unidades: l.unidades,
  };
}

function aDto({ labor, ...nombres }: FilaDeLabor, detalle: Array<typeof trabajadoresDeLabor.$inferSelect>): LaborDto {
  return {
    ...datosDeLaborDe(labor),
    ...nombres,
    ...dineroDe(labor),
    trabajadores: detalle.map(trabajadorADto),
    avisos: avisosDe(labor),
  };
}

export class ConsultasDeLaboresDrizzle implements ConsultasDeLabores {
  async listar(filtros: FiltrosDeLabores): Promise<LaborDto[]> {
    const filas = await this.consultaBase()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(labores.fecha), desc(labores.anio), desc(labores.numero))
      .limit(500);
    return this.conDetalle(filas);
  }

  async obtener(laborId: string): Promise<LaborDto> {
    const filas = await this.consultaBase().where(eq(labores.id, laborId));
    const [dto] = await this.conDetalle(filas);
    if (!dto) throw new RecursoNoEncontrado('La labor');
    return dto;
  }

  async recientes(usuarioId: string): Promise<CamposRecientesDto> {
    const propias = and(eq(labores.creadoPor, usuarioId), gte(labores.creadoEn, HACE_30_DIAS));
    const ciclosUsados = await this.ciclosAbiertosUsados(propias);
    const porcentajes = ciclosUsados.length
      ? await porcentajesDelPresupuesto(ciclosUsados.map((ciclo) => ciclo.id))
      : new Map<string, string | null>();
    return {
      ciclos: ciclosUsados.map((ciclo) => ({ ...ciclo, porcentajeDelPresupuesto: porcentajes.get(ciclo.id) ?? null })),
      tiposDeLabor: await this.tiposUsados(propias),
      bodegas: await this.bodegasUsadas(usuarioId),
    };
  }

  /** Las bodegas de sus últimas aplicaciones: la RLS de Inventarios solo deja las que el usuario ve (S-6). */
  private bodegasUsadas(usuarioId: string) {
    return transaccionEnCurso()
      .select({ id: bodegas.id, nombre: bodegas.nombre })
      .from(aplicaciones)
      .innerJoin(bodegas, eq(aplicaciones.bodegaId, bodegas.id))
      .where(and(eq(aplicaciones.creadoPor, usuarioId), gte(aplicaciones.creadoEn, HACE_30_DIAS)))
      .groupBy(bodegas.id)
      .orderBy(desc(sql`max(${aplicaciones.creadoEn})`))
      .limit(5);
  }

  private ciclosAbiertosUsados(propias: SQL | undefined) {
    return transaccionEnCurso()
      .select({ id: ciclos.id, codigo: ciclos.codigo, nombre: ciclos.nombre, localidadId: ciclos.localidadId })
      .from(labores)
      .innerJoin(ciclos, eq(labores.cicloId, ciclos.id))
      .where(and(propias, inArray(ciclos.estado, ['planificado', 'en_curso'])))
      .groupBy(ciclos.id)
      .orderBy(desc(sql`max(${labores.creadoEn})`))
      .limit(20);
  }

  private tiposUsados(propias: SQL | undefined) {
    return transaccionEnCurso()
      .select({ id: tiposDeLabor.id, nombre: tiposDeLabor.nombre, rubroId: tiposDeLabor.rubroId })
      .from(labores)
      .innerJoin(tiposDeLabor, eq(labores.tipoDeLaborId, tiposDeLabor.id))
      .where(propias)
      .groupBy(tiposDeLabor.id)
      .orderBy(desc(sql`count(*)`), asc(tiposDeLabor.nombre));
  }

  private async conDetalle(filas: FilaDeLabor[]): Promise<LaborDto[]> {
    if (filas.length === 0) return [];
    const detalle = await transaccionEnCurso()
      .select()
      .from(trabajadoresDeLabor)
      .where(
        and(
          inArray(
            trabajadoresDeLabor.laborId,
            filas.map((fila) => fila.labor.id),
          ),
          eq(trabajadoresDeLabor.vigente, true),
        ),
      )
      .orderBy(asc(trabajadoresDeLabor.nombre));
    return filas.map((fila) =>
      aDto(
        fila,
        detalle.filter((t) => t.laborId === fila.labor.id),
      ),
    );
  }

  private consultaBase() {
    return transaccionEnCurso()
      .select(COLUMNAS)
      .from(labores)
      .innerJoin(ciclos, eq(labores.cicloId, ciclos.id))
      .innerJoin(tiposDeLabor, eq(labores.tipoDeLaborId, tiposDeLabor.id))
      .innerJoin(rubros, eq(labores.rubroId, rubros.id))
      .leftJoin(parcelas, eq(labores.parcelaId, parcelas.id));
  }
}
