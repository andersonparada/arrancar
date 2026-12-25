import type { ClaseDeTrabajo, NaturalezaDeLaLabor } from './datos-de-puesto.js';
import type { DatosDeRelacion } from './datos-de-relacion.js';
import type { ActividadDeSalarioMinimo } from './salario-minimo.js';
import { diasDelPeriodo, sumarDias } from './periodos-de-planilla.js';

/**
 * Lo que conviene avisar del contrato de una persona (`docs/modulos/diseno-planilla.md` §23.3 y §23.7.6). No bloquea nada
 * y no lleva cifras; los marcados con `*` en el diseño entran después en el reporte de contingencia.
 */
export type AvisoDeContrato =
  | 'posible_contrato_indefinido'
  | 'contrato_sin_enviar_a_dgt'
  | 'modificacion_sin_enviar_a_dgt'
  | 'contrato_verbal_sin_constancia'
  | 'contrato_verbal_no_permitido'
  | 'antiguedad_por_revisar'
  | 'finiquito_sin_pagar';

/** Plazo de CT art. 28 para enviar un contrato escrito, o su modificación, a la Dirección General de Trabajo (días calendario). */
const DIAS_PARA_ENVIAR_A_LA_DGT = 15;

export interface RelacionParaAvisosDeContrato extends Pick<
  DatosDeRelacion,
  | 'fechaDeInicio'
  | 'antiguedadDesde'
  | 'tipoDeContrato'
  | 'contratoEscrito'
  | 'fechaDeCelebracion'
  | 'fechaDeEnvioADgt'
  | 'constanciaVerbalEntregadaEn'
> {
  fechaDeFin: string | null;
  /** El plazo para enviar el contrato a la DGT corre desde aquí si se corrigió la fecha de ingreso. */
  inicioCorregidoEn?: string | null;
  /** Naturaleza del puesto de su última condición, si se pudo leer. */
  naturalezaDelPuesto: NaturalezaDeLaLabor | null;
  /** Una relación a plazo con novedades después de su fecha de fin estimada. */
  conNovedadesTrasElPlazo: boolean;
  /** Tiene un finiquito vigente ya pagado. */
  conFiniquito?: boolean;
}

/** Lo que de una condición hace falta para los avisos del contrato. */
export interface CondicionParaAvisosDeContrato {
  fechaDeEnvioADgt: string | null;
  vigenteDesde: string;
  relacionId: string;
  puestoId: string;
  salarioBase: string | null;
  jornada: string;
  actividad: ActividadDeSalarioMinimo;
  claseDeTrabajo: ClaseDeTrabajo;
}

const vencido = (desde: string, hoy: string): boolean => hoy > sumarDias(desde, DIAS_PARA_ENVIAR_A_LA_DGT);

/** Un contrato a plazo u obra con labor permanente, o que sigue con novedades pasado su plazo, se tiene por indefinido (art. 26). */
export function esPosibleContratoIndefinido(
  relacion: Pick<RelacionParaAvisosDeContrato, 'tipoDeContrato' | 'naturalezaDelPuesto' | 'conNovedadesTrasElPlazo'>,
): boolean {
  const aPlazo = relacion.tipoDeContrato !== 'indefinido';
  return aPlazo && (relacion.naturalezaDelPuesto === 'permanente' || relacion.conNovedadesTrasElPlazo);
}

function avisosDelPlazo(relacion: RelacionParaAvisosDeContrato): AvisoDeContrato[] {
  return esPosibleContratoIndefinido(relacion) ? ['posible_contrato_indefinido'] : [];
}

/** El plazo corre desde la celebración, o desde que se corrigió la fecha de ingreso si fue después. */
const desdeCuandoEnviar = (celebracion: string | null, corregido?: string | null): string | null =>
  celebracion !== null && corregido && corregido > celebracion ? corregido : celebracion;

/** El contrato escrito se envía a la DGT en 15 días; el verbal lleva su constancia (arts. 27 y 28). */
function avisosDelPapel(relacion: RelacionParaAvisosDeContrato, hoy: string): AvisoDeContrato[] {
  const { contratoEscrito, fechaDeCelebracion, fechaDeEnvioADgt, constanciaVerbalEntregadaEn } = relacion;
  if (!contratoEscrito) return constanciaVerbalEntregadaEn === null ? ['contrato_verbal_sin_constancia'] : [];
  const desde = desdeCuandoEnviar(fechaDeCelebracion, relacion.inicioCorregidoEn);
  const sinEnviar = fechaDeEnvioADgt === null && desde !== null && vencido(desde, hoy);
  return sinEnviar ? ['contrato_sin_enviar_a_dgt'] : [];
}

/**
 * El contrato verbal solo vale para labor agrícola o ganadera, doméstica y obra de poco valor (art. 27): sin contrato
 * escrito, otra labor que pase de los días de la ley se avisa. Sin la cifra no se evalúa.
 */
function avisoDelContratoVerbal(
  relacion: RelacionParaAvisosDeContrato,
  contexto: { hoy: string; condicion: CondicionParaAvisosDeContrato | null; diasMaxContratoVerbal: number | null },
): AvisoDeContrato[] {
  const { condicion, diasMaxContratoVerbal, hoy } = contexto;
  if (relacion.contratoEscrito || condicion === null || diasMaxContratoVerbal === null) return [];
  const labor = condicion.claseDeTrabajo === 'domestico' || condicion.actividad === 'agricola';
  const dias = diasDelPeriodo({ desde: relacion.fechaDeInicio, hasta: hoy });
  return !labor && dias > diasMaxContratoVerbal ? ['contrato_verbal_no_permitido'] : [];
}

/** Una condición que cambia salario, puesto o jornada respecto de la anterior de la misma relación es una modificación. */
function esModificacion(condicion: CondicionParaAvisosDeContrato, anterior: CondicionParaAvisosDeContrato): boolean {
  return (
    condicion.puestoId !== anterior.puestoId ||
    condicion.salarioBase !== anterior.salarioBase ||
    condicion.jornada !== anterior.jornada
  );
}

/** Modificaciones de un contrato escrito sin enviar a la DGT pasados 15 días de su vigencia. */
function avisoDeModificaciones(
  condiciones: readonly CondicionParaAvisosDeContrato[],
  relacionesEscritas: ReadonlySet<string>,
  hoy: string,
): AvisoDeContrato[] {
  const sinEnviar = condiciones.some((condicion) => {
    const anterior = condiciones
      .filter((otra) => otra.relacionId === condicion.relacionId && otra.vigenteDesde < condicion.vigenteDesde)
      .sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde))[0];
    return (
      relacionesEscritas.has(condicion.relacionId) &&
      anterior !== undefined &&
      esModificacion(condicion, anterior) &&
      condicion.fechaDeEnvioADgt === null &&
      vencido(condicion.vigenteDesde, hoy)
    );
  });
  return sinEnviar ? ['modificacion_sin_enviar_a_dgt'] : [];
}

/** La antigüedad corrió desde el inicio y había otra relación antes: la propuesta cortó y alguien debe revisarla. */
function avisoDeAntiguedad(relacion: RelacionParaAvisosDeContrato, hayAnteriores: boolean): AvisoDeContrato[] {
  return hayAnteriores && relacion.antiguedadDesde === relacion.fechaDeInicio ? ['antiguedad_por_revisar'] : [];
}

/**
 * La última relación terminó y su finiquito no se aprobó pasados los días que la empresa se da para pagarlo
 * (`planilla.finiquito.dias_para_pagar`, §23.7.6): se avisa para no dejarlo olvidado.
 */
function avisoDelFiniquito(
  ultima: RelacionParaAvisosDeContrato | undefined,
  contexto: { hoy: string; diasParaPagarElFiniquito?: number },
): AvisoDeContrato[] {
  const fin = ultima?.fechaDeFin;
  if (fin === undefined || fin === null || ultima?.conFiniquito !== false) return [];
  return contexto.hoy > sumarDias(fin, contexto.diasParaPagarElFiniquito ?? 0) ? ['finiquito_sin_pagar'] : [];
}

export interface FichaParaAvisosDeContrato {
  /** La más reciente primero. */
  relaciones: ReadonlyArray<RelacionParaAvisosDeContrato & { id: string }>;
  condiciones: readonly CondicionParaAvisosDeContrato[];
}

/** Los avisos del contrato de la relación vigente de la persona (sin repetir). */
export function avisosDeContrato(
  ficha: FichaParaAvisosDeContrato,
  contexto: { hoy: string; diasMaxContratoVerbal: number | null; diasParaPagarElFiniquito?: number },
): AvisoDeContrato[] {
  const vigente = ficha.relaciones.find(({ fechaDeFin }) => fechaDeFin === null);
  if (vigente === undefined) return avisoDelFiniquito(ficha.relaciones[0], contexto);
  const condicion = ficha.condiciones.find(({ relacionId }) => relacionId === vigente.id) ?? null;
  const propias = ficha.condiciones.filter(({ relacionId }) => relacionId === vigente.id);
  const escritas = new Set(vigente.contratoEscrito ? [vigente.id] : []);
  return [
    ...avisosDelPlazo(vigente),
    ...avisosDelPapel(vigente, contexto.hoy),
    ...avisoDelContratoVerbal(vigente, { ...contexto, condicion }),
    ...avisoDeModificaciones(propias, escritas, contexto.hoy),
    ...avisoDeAntiguedad(vigente, ficha.relaciones.length > 1),
  ];
}
