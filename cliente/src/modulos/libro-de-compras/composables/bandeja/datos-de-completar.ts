import type { DestinoDeDocumento } from '../../servicios/documentos.api';
import type { CambiosAlBorrador, DteRecibido, PeticionDeCompletar } from '../../servicios/dte-recibidos.api';
import { familiaDelCodigo, llevaFacturaAfectada } from '../documentos/tipos-de-documento-sat';
import { edicionDePagoVacia, respuestaDePago, type EdicionDePago } from '../pagos/edicion-de-pago';
import { pideElPago } from './datos-de-la-bandeja';

/** Lo que el usuario escoge en «Completar»: lo que deja vacío no se toca en ninguna de las filas. */
export interface EdicionDeCompletar {
  abierta: boolean;
  conceptoId: string | null;
  destino: DestinoDeDocumento | null;
  fechaRecepcion: string;
  /** Pone en cada fila su fecha de emisión como fecha de recepción. */
  usarFechaDeEmision: boolean;
  documentoAfectadoId: string | null;
  /** «¿Ya se pagó?»; sin contestar no se toca. */
  pago: EdicionDePago;
}

export const edicionDeCompletarVacia = (): EdicionDeCompletar => ({
  abierta: false,
  conceptoId: null,
  destino: null,
  fechaRecepcion: '',
  usarFechaDeEmision: false,
  documentoAfectadoId: null,
  pago: edicionDePagoVacia(),
});

/** Si se manda la fila a otro destino, lo contestado del pago ya no aplica. */
function cambioDelPago({ pago, destino }: EdicionDeCompletar): CambiosAlBorrador {
  const respuesta = respuestaDePago(pago);
  return respuesta && (!destino || destino === 'libro-de-compras') ? { pago: respuesta } : {};
}

/** Los cambios que se mandan: solo lo escogido. La fecha escrita pierde frente a «Usar la fecha de emisión». */
export function cambiosDeCompletar(edicion: EdicionDeCompletar): CambiosAlBorrador {
  const cambios: CambiosAlBorrador = {};
  if (edicion.conceptoId) cambios.conceptoId = edicion.conceptoId;
  if (edicion.destino) cambios.destino = edicion.destino;
  if (edicion.fechaRecepcion && !edicion.usarFechaDeEmision) cambios.fechaRecepcion = edicion.fechaRecepcion;
  if (edicion.documentoAfectadoId) cambios.documentoAfectadoId = edicion.documentoAfectadoId;
  return { ...cambios, ...cambioDelPago(edicion) };
}

export const peticionDeCompletar = (ids: string[], edicion: EdicionDeCompletar): PeticionDeCompletar => ({
  ids,
  cambios: cambiosDeCompletar(edicion),
  aplicarPropuestas: edicion.usarFechaDeEmision ? ['fechaRecepcion'] : [],
});

/** Hay algo escogido; sin eso, «Completar» no tiene nada que guardar. */
export const hayAlgoQueCompletar = (edicion: EdicionDeCompletar): boolean =>
  edicion.usarFechaDeEmision || Object.keys(cambiosDeCompletar(edicion)).length > 0;

/**
 * Si «Completar» pregunta por el pago: se escogió «Compras ya pagadas», o no se cambia el destino y ya van ahí
 * (porque es el único o porque todas las filas marcadas lo tienen).
 */
export function preguntaElPago(
  destino: DestinoDeDocumento | null,
  filas: readonly DteRecibido[],
  destinos: readonly (DestinoDeDocumento | null)[],
): boolean {
  if (destino) return destino === 'libro-de-compras';
  const elUnico = destinos.filter(Boolean).join() === 'libro-de-compras';
  return elUnico || (filas.length > 0 && filas.every(pideElPago));
}

/**
 * El día con que se pregunta por el dinero guardado al completar: el escrito o, sin él, el de la factura más nueva.
 * Quien lleva dinero guardado lo lleva desde un día en adelante: si alguna fila pide la pregunta, la más nueva también.
 */
export function fechaDelGuardadoDeLaTanda(fecha: string, filas: readonly DteRecibido[]): string {
  const facturas = filas.filter((fila) => familiaDelCodigo(fila.tipoDte) !== 'nota_de_credito');
  return (
    fecha ||
    (facturas
      .map((fila) => fila.fechaEmision.slice(0, 10))
      .sort()
      .at(-1) ??
      '')
  );
}

/** La nota que se completa, si se marcó una sola: la factura que corrige es de cada nota y no se escoge en lote. */
export function notaPorCompletar(filas: readonly DteRecibido[]): DteRecibido | null {
  const [unica] = filas;
  return filas.length === 1 && unica && llevaFacturaAfectada(unica.tipoDte) ? unica : null;
}

/** Alguna de las filas es agente de retención del IVA y no tiene fecha de recepción propuesta. */
export const algunaPideLaRecepcion = (filas: readonly DteRecibido[]): boolean =>
  filas.some(({ propuesta }) => propuesta?.recepcionObligatoria === true);
