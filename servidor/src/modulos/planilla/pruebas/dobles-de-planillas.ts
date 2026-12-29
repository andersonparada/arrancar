import type { DescansosDeLaPersona } from '../aplicacion/puertos/puertos-de-novedades.js';
import type { RegistroDeOperaciones } from '../aplicacion/puertos/registro-de-operaciones.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { FiltroDeNovedades, NovedadDto } from '../aplicacion/dto/novedad.dto.js';
import type { FiltroDePlanillas, PlanillaDto } from '../aplicacion/dto/planilla.dto.js';
import type {
  CondicionDeLaFecha,
  ConsultasDeNovedades,
  PrecioPorUnidad,
  RegistradoEnLaFecha,
  RepositorioDeNovedades,
} from '../aplicacion/puertos/puertos-de-novedades.js';
import type {
  ConsultasDePlanillas,
  Intervencion,
  RegistroDeIntervinientes,
  RepositorioDePlanillas,
} from '../aplicacion/puertos/puertos-de-planillas.js';
import type { Novedad, NovedadId } from '../dominio/novedad.js';
import type { Periodo } from '../dominio/periodos-de-planilla.js';
import type { Planilla, PlanillaId } from '../dominio/planilla.js';
import type { ConceptoDeNovedad } from '../dominio/reglas-de-novedad.js';

function planillaADto(planilla: Planilla): PlanillaDto {
  const { id, empresaId, calculadaPor, aprobadaPor, anuladaPor, calculadaEn, aprobadaEn, anuladaEn, ...datos } =
    planilla.instantanea();
  return {
    ...datos,
    id: id.valor,
    calculadaEn: calculadaEn?.toISOString() ?? null,
    aprobadaEn: aprobadaEn?.toISOString() ?? null,
    anuladaEn: anuladaEn?.toISOString() ?? null,
    totalReintegros: '0.00',
  };
}

/** Guarda las planillas en memoria y responde tanto de repositorio como de consultas. */
export class PlanillasEnMemoria implements RepositorioDePlanillas, ConsultasDePlanillas {
  readonly registros = new Map<string, Planilla>();
  /** Las novedades que cada planilla tomó, para comprobar que descartarla las libera. */
  readonly novedadesTomadas = new Map<string, string[]>();

  async buscar(id: PlanillaId): Promise<Planilla | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async bloquear(): Promise<void> {}

  async agregar(planilla: Planilla): Promise<void> {
    this.registros.set(planilla.id.valor, planilla);
  }

  async guardar(planilla: Planilla): Promise<void> {
    this.registros.set(planilla.id.valor, planilla);
  }

  async eliminar(planilla: Planilla): Promise<void> {
    this.registros.delete(planilla.id.valor);
  }

  async liberarNovedades(planillaId: string): Promise<void> {
    this.novedadesTomadas.delete(planillaId);
  }

  async listar(filtro: FiltroDePlanillas): Promise<PlanillaDto[]> {
    return [...this.registros.values()]
      .map(planillaADto)
      .filter((p) => filtro.grupoDePagoId === undefined || p.grupoDePagoId === filtro.grupoDePagoId)
      .filter((p) => filtro.estado === undefined || p.estado === filtro.estado)
      .sort((a, b) => b.desde.localeCompare(a.desde));
  }

  async obtener(planillaId: string): Promise<PlanillaDto> {
    const planilla = this.registros.get(planillaId);
    if (!planilla) throw new RecursoNoEncontrado('La planilla');
    return planillaADto(planilla);
  }

  async ultimoPeriodoDelGrupo(grupoDePagoId: string): Promise<string | null> {
    const hastas = this.ordinariasVigentes(grupoDePagoId).map((p) => p.hasta);
    return hastas.sort().at(-1) ?? null;
  }

  /** Lo que las pruebas anotan como día de cuadrilla: grupo y fecha. */
  readonly diasAnotados: { grupoDePagoId: string; fecha: string }[] = [];

  async primerDiaAnotado(grupoDePagoId: string, desde: string | null): Promise<string | null> {
    const fechas = this.diasAnotados
      .filter((d) => d.grupoDePagoId === grupoDePagoId && (desde === null || d.fecha >= desde))
      .map((d) => d.fecha);
    return fechas.sort()[0] ?? null;
  }

  async hayOrdinariaQueSeCruza(grupoDePagoId: string, periodo: Periodo): Promise<boolean> {
    return this.ordinariasVigentes(grupoDePagoId).some((p) => p.desde <= periodo.hasta && p.hasta >= periodo.desde);
  }

  async hayComplementariaPendiente(originalId: string): Promise<boolean> {
    return [...this.registros.values()]
      .map(planillaADto)
      .some((p) => p.complementaA === originalId && (p.estado === 'borrador' || p.estado === 'calculada'));
  }

  private ordinariasVigentes(grupoDePagoId: string): PlanillaDto[] {
    return [...this.registros.values()]
      .map(planillaADto)
      .filter((p) => p.grupoDePagoId === grupoDePagoId && p.tipo === 'ordinaria' && p.estado !== 'anulada');
  }
}

function novedadADto(novedad: Novedad): NovedadDto {
  const { id, empresaId, documentoDeOrigenId, asistenteId, ...datos } = novedad.instantanea();
  return {
    ...datos,
    jornadaDeCuadrillaId: null,
    id: id.valor,
    localidadId: datos.localidadId,
    periodoDePrestacion: datos.periodoDePrestacion ?? null,
  };
}

/** Guarda las novedades en memoria; la condición de cada persona, los conceptos y lo registrado se fijan desde la prueba. */
export class NovedadesEnMemoria implements RepositorioDeNovedades, ConsultasDeNovedades {
  readonly registros = new Map<string, Novedad>();
  readonly condiciones = new Map<string, CondicionDeLaFecha>();
  readonly conceptos = new Map<string, ConceptoDeNovedad>();
  readonly registrado = new Map<string, RegistradoEnLaFecha>();
  readonly precios = new Map<string, PrecioPorUnidad>();

  async buscar(id: NovedadId): Promise<Novedad | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregarVarias(novedades: Novedad[]): Promise<void> {
    for (const novedad of novedades) this.registros.set(novedad.id.valor, novedad);
  }

  async bloquearPersonas(): Promise<void> {}

  async guardar(novedad: Novedad): Promise<void> {
    this.registros.set(novedad.id.valor, novedad);
  }

  async listar(filtro: FiltroDeNovedades): Promise<NovedadDto[]> {
    return [...this.registros.values()]
      .map(novedadADto)
      .filter((n) => n.estado === 'vigente')
      .filter((n) => filtro.grupoDePagoId === undefined || n.grupoDePagoId === filtro.grupoDePagoId)
      .filter((n) => filtro.desde === undefined || n.fecha >= filtro.desde)
      .filter((n) => filtro.hasta === undefined || n.fecha <= filtro.hasta);
  }

  async obtener(novedadId: string): Promise<NovedadDto> {
    const novedad = this.registros.get(novedadId);
    if (!novedad) throw new RecursoNoEncontrado('La novedad');
    return novedadADto(novedad);
  }

  async condicionDeLaFecha(trabajadorId: string): Promise<CondicionDeLaFecha | null> {
    return this.condiciones.get(trabajadorId) ?? null;
  }

  async concepto(conceptoId: string): Promise<ConceptoDeNovedad | null> {
    return this.conceptos.get(conceptoId) ?? null;
  }

  async precioPorUnidad(_condicionId: string, conceptoId: string): Promise<PrecioPorUnidad | null> {
    return this.precios.get(conceptoId) ?? null;
  }

  async registradoEn(trabajadorId: string, fecha: string): Promise<RegistradoEnLaFecha> {
    return this.registrado.get(`${trabajadorId}|${fecha}`) ?? { dias: 0, horas: 0, horasEnDescanso: 0 };
  }
}

/** Anota las intervenciones en una lista. */
export class IntervinientesEnMemoria implements RegistroDeIntervinientes {
  readonly anotadas: Intervencion[] = [];

  async anotar(intervenciones: Intervencion[]): Promise<void> {
    this.anotadas.push(...intervenciones);
  }
}

/** El registro de claves de idempotencia en memoria. */
export class OperacionesEnMemoria implements RegistroDeOperaciones {
  readonly guardadas = new Map<string, unknown>();

  async buscar(clave: string, operacion: string): Promise<unknown> {
    return this.guardadas.get(`${operacion}|${clave}`) ?? null;
  }

  async guardar(_empresaId: string, entrada: { clave: string; operacion: string; resultado: unknown }): Promise<void> {
    this.guardadas.set(`${entrada.operacion}|${entrada.clave}`, entrada.resultado);
  }
}

/** Ninguna fecha es de descanso ni hay nada anotado: las pruebas que no miran el trabajo en descanso. */
export const SIN_DESCANSOS: DescansosDeLaPersona = {
  descansoDe: async () => 'no',
  yaAnotado: async () => ({ enElDia: false, enNovedades: false }),
};
