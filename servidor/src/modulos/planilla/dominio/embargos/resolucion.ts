import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DestinoDeLoRetenido, Firmeza, TipoDeResolucion } from './datos-de-autorizacion.js';
import { ResolucionInvalida, ResolucionNoOrdenaCesar, ResolucionTodaviaNoRige } from './errores-de-embargo.js';

/** Lo que se escribe de una resolución del juzgado (`diseno-planilla.md` §43.3 b). */
export interface DatosDeResolucion {
  tipo: TipoDeResolucion;
  /** Nulo si la resolución no trae número. */
  numero: string | null;
  fecha: string;
  recibidaEl: string;
  recibidaPor: string;
  dejaDeRetenerDesde: string | null;
  destinoDeLoRetenido: DestinoDeLoRetenido | null;
  firmeza: Firmeza | null;
  montoAlcanzado: string | null;
  notas: string | null;
}

type Regla = [incumple: boolean, mensaje: string];

/** Obligatoria al levantar y al mandar devolver; opcional en lo demás que diga qué hacer con lo retenido. */
function reglasDeFirmeza({ tipo, firmeza, destinoDeLoRetenido }: DatosDeResolucion): Regla[] {
  const falta = firmeza === null;
  return [
    [tipo === 'levantamiento' && falta, 'Indique si consta que la resolución está firme.'],
    [
      tipo !== 'levantamiento' && tipo !== 'sobre_lo_retenido' && !falta,
      'La firmeza solo se indica en un levantamiento o en lo retenido.',
    ],
    [
      tipo === 'sobre_lo_retenido' && ordenaDevolver({ destinoDeLoRetenido }) && falta,
      'Para devolver, indique si consta que la resolución está firme.',
    ],
  ];
}

/** Lo que cada tipo dice: cada fila es una regla y su mensaje. */
function exigirLoDelTipo(datos: DatosDeResolucion): void {
  const conDestino = datos.tipo === 'levantamiento' || datos.tipo === 'sobre_lo_retenido';
  const reglas: Regla[] = [
    ...reglasDeFirmeza(datos),
    [conDestino !== (datos.destinoDeLoRetenido !== null), 'Indique qué se hace con lo retenido solo donde se dice.'],
    [
      datos.tipo === 'sobre_lo_retenido' && datos.destinoDeLoRetenido === 'no_lo_dice',
      'Esta resolución responde qué hacer con lo retenido.',
    ],
    [
      datos.montoAlcanzado !== null && (datos.tipo !== 'no_pagar' || aCentavos(datos.montoAlcanzado) <= 0),
      'El monto alcanzado es mayor que cero y solo va en una orden de no pagar.',
    ],
  ];
  const falla = reglas.find(([incumple]) => incumple);
  if (falla) throw new ResolucionInvalida(falla[1]);
}

/**
 * La resolución lista para guardar. En un levantamiento, sin fecha se deja de retener desde que se recibió.
 * @throws ResolucionInvalida
 */
export function resolucionValida(datos: DatosDeResolucion, hoy: string): DatosDeResolucion {
  if (datos.fecha > datos.recibidaEl || datos.recibidaEl > hoy) {
    throw new ResolucionInvalida('La fecha no puede ser posterior a la recepción, ni la recepción futura.');
  }
  exigirLoDelTipo(datos);
  const desde = datos.tipo === 'levantamiento' ? (datos.dejaDeRetenerDesde ?? datos.recibidaEl) : null;
  return { ...datos, dejaDeRetenerDesde: desde };
}

/** ¿Esta resolución ordena devolverle al trabajador lo retenido? */
export const ordenaDevolver = (datos: Pick<DatosDeResolucion, 'destinoDeLoRetenido'>): boolean =>
  datos.destinoDeLoRetenido === 'devolver_al_trabajador';

const ORDENAN_CESAR: readonly TipoDeResolucion[] = ['levantamiento', 'reduccion_o_aclaracion'];

/** ¿Es de las que mandan dejar de retener? */
export const ordenaCesar = ({ tipo }: Pick<DatosDeResolucion, 'tipo'>): boolean => ORDENAN_CESAR.includes(tipo);

/**
 * ¿Levanta la orden y la fecha que dice ya llegó? Solo entonces se puede decir que el juzgado manda dejar de retener:
 * una reducción o aclaración sirve de sustento para terminar (§43.6), pero la orden sigue en pie.
 */
export const yaLevanta = (
  { tipo, dejaDeRetenerDesde }: Pick<DatosDeResolucion, 'tipo' | 'dejaDeRetenerDesde'>,
  hoy: string,
): boolean => tipo === 'levantamiento' && (dejaDeRetenerDesde === null || dejaDeRetenerDesde <= hoy);

/**
 * Terminar un embargo lo ordena un levantamiento, o una reducción o aclaración, y desde la fecha que diga.
 * @throws ResolucionNoOrdenaCesar o ResolucionTodaviaNoRige
 */
export function exigirQueOrdeneCesar(
  { tipo, dejaDeRetenerDesde }: Pick<DatosDeResolucion, 'tipo' | 'dejaDeRetenerDesde'>,
  hoy: string,
): void {
  if (!ordenaCesar({ tipo })) throw new ResolucionNoOrdenaCesar();
  if (dejaDeRetenerDesde !== null && dejaDeRetenerDesde > hoy) throw new ResolucionTodaviaNoRige(dejaDeRetenerDesde);
}

type EnLaOrden = Pick<DatosDeResolucion, 'tipo' | 'destinoDeLoRetenido'> & {
  id: string;
  descuentoId: string;
  anulada: boolean;
};

const ENTREGAN: readonly (DestinoDeLoRetenido | null)[] = ['entregar_al_acreedor', 'entregar_al_juzgado'];

/** Manda no pagar o entregar; de otra ficha que la nombra, solo cuenta la de no pagar. */
const mandaNoDevolver = (resolucion: EnLaOrden, descuentoId: string): boolean =>
  !resolucion.anulada &&
  (resolucion.tipo === 'no_pagar' ||
    (resolucion.descuentoId === descuentoId && ENTREGAN.includes(resolucion.destinoDeLoRetenido)));

/**
 * ¿Una resolución posterior a la citada manda no devolver? `deLaOrden` son las que nombran la orden, la más reciente
 * primero (por recepción y, en empate, por registro).
 */
export function superadaParaDevolver(
  deLaOrden: readonly EnLaOrden[],
  { resolucionId, descuentoId }: { resolucionId: string; descuentoId: string },
): boolean {
  const citada = deLaOrden.findIndex(({ id }) => id === resolucionId);
  return deLaOrden.slice(0, Math.max(0, citada)).some((posterior) => mandaNoDevolver(posterior, descuentoId));
}
