import type { NaturalezaDeLaLabor } from './datos-de-puesto.js';
import type { CausaDeFin } from './datos-de-relacion.js';
import { diasDelPeriodo } from './periodos-de-planilla.js';

/** La relación anterior de la persona en la misma empresa, tal como la ve la cadena (`docs/modulos/diseno-planilla.md` §23.7.4). */
export interface RelacionAnteriorDeLaCadena {
  antiguedadDesde: string;
  /** Una relación anterior ya terminó: no puede haber dos vigentes. */
  fechaDeFin: string;
  causaDeFin: CausaDeFin;
  /** Naturaleza del puesto de su última condición; `null` si no se pudo leer. */
  naturalezaDelPuesto: NaturalezaDeLaLabor | null;
  posibleContratoIndefinido: boolean;
  /** Tiene un recibo de finiquito vigente pagado (o sin pago). */
  finiquitoPagado: boolean;
}

export interface RelacionNueva {
  fechaDeInicio: string;
  /** Naturaleza del puesto de su primera condición. */
  naturalezaDelPuesto: NaturalezaDeLaLabor;
}

export interface AntiguedadPropuesta {
  antiguedadDesde: string;
  /** La propuesta corta la antigüedad: conviene que alguien la revise (aviso `antiguedad_por_revisar`). */
  porRevisar: boolean;
}

/** Los días que pasaron sin relación entre el fin de una y el inicio de la siguiente. */
export function diasDeHueco(anterior: { fechaDeFin: string }, fechaDeInicio: string): number {
  return Math.max(0, diasDelPeriodo({ desde: anterior.fechaDeFin, hasta: fechaDeInicio }) - 2);
}

/**
 * Las cuatro condiciones para cortar la antigüedad (art. 26, 82 c y d, 23 y 86 del Código de Trabajo): la labor anterior
 * era realmente temporal, terminó por fin de plazo u obra con su finiquito pagado, es el mismo patrono (la cadena solo
 * mira relaciones de la empresa) y la nueva labor tampoco es permanente.
 */
function cumpleLasCondicionesParaCortar(anterior: RelacionAnteriorDeLaCadena, nueva: RelacionNueva): boolean {
  const eraTemporal = anterior.naturalezaDelPuesto === 'temporal' && !anterior.posibleContratoIndefinido;
  const terminoPorPlazo = anterior.causaDeFin === 'fin_de_plazo_u_obra' && anterior.finiquitoPagado;
  return eraTemporal && terminoPorPlazo && nueva.naturalezaDelPuesto === 'temporal';
}

/**
 * Desde cuándo corre la antigüedad de una relación nueva (§23.7.4). Sin relación anterior, desde su inicio. Con ella, la
 * hereda salvo que se cumplan las cuatro condiciones: entonces corta (empieza en la fecha de inicio) y la propuesta queda
 * «por revisar». Con `diasDeHuecoQueNoCortan` (la cifra pendiente del abogado, P-40), un hueco menor tampoco corta; mientras
 * sea nula, el hueco no se evalúa. Es una propuesta: quien da el alta puede corregirla con motivo.
 */
export function proponerAntiguedad(
  nueva: RelacionNueva,
  contexto: { anterior: RelacionAnteriorDeLaCadena | null; diasDeHuecoQueNoCortan: number | null },
): AntiguedadPropuesta {
  const { anterior, diasDeHuecoQueNoCortan } = contexto;
  if (anterior === null) return { antiguedadDesde: nueva.fechaDeInicio, porRevisar: false };
  const corta =
    cumpleLasCondicionesParaCortar(anterior, nueva) &&
    (diasDeHuecoQueNoCortan === null || diasDeHueco(anterior, nueva.fechaDeInicio) >= diasDeHuecoQueNoCortan);
  if (!corta) return { antiguedadDesde: anterior.antiguedadDesde, porRevisar: false };
  return { antiguedadDesde: nueva.fechaDeInicio, porRevisar: true };
}
