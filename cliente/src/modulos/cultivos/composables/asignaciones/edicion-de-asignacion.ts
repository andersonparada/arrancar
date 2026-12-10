import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDeAsignacion, LineaPorAsignar, MovimientoPorAsignar } from '../../servicios/asignaciones.api';

/** Lo que se asigna: una línea del Libro de compras o un egreso de Bancos. */
export type OrigenElegido =
  { tipo: 'linea'; linea: LineaPorAsignar } | { tipo: 'movimiento'; movimiento: MovimientoPorAsignar };

/** Lo escrito en la ventana de asignar. */
export interface EdicionDeAsignacion {
  abierta: boolean;
  origen: OrigenElegido | null;
  destino: 'ciclo' | 'bolsa';
  cicloId: string | null;
  localidadId: string | null;
  rubroId: string | null;
  monto: string;
  observaciones: string;
}

/** Lo que se recuerda de la última asignación para ofrecerlo de entrada en la siguiente. */
export type DestinoRecordado = Pick<EdicionDeAsignacion, 'destino' | 'cicloId' | 'localidadId' | 'rubroId'>;

export const SIN_DESTINO: DestinoRecordado = { destino: 'ciclo', cicloId: null, localidadId: null, rubroId: null };

export const ASIGNACION_CERRADA: EdicionDeAsignacion = {
  abierta: false,
  origen: null,
  ...SIN_DESTINO,
  monto: '',
  observaciones: '',
};

/** Lo que queda por asignar del origen, como texto. */
export const porAsignarDe = (origen: OrigenElegido): string =>
  origen.tipo === 'linea' ? origen.linea.porAsignar : origen.movimiento.porAsignar;

/** Un costo sin factura no es deducible del ISR: la ventana lo advierte. */
export const sinFacturaDe = (origen: OrigenElegido): boolean => origen.tipo === 'movimiento' || origen.linea.sinFactura;

/** Una cifra en quetzales («125.5», «125.50») a centavos; `null` si no es un monto válido. */
export function centavosDe(texto: string): number | null {
  const limpio = texto.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  return Math.round(Number(limpio) * 100);
}

const comoTexto = (centavos: number): string => (centavos / 100).toFixed(2);

/** La ventana de asignar un origen: por omisión todo lo que falta, con el destino de la vez anterior. */
export function asignacionNueva(origen: OrigenElegido, previo: DestinoRecordado): EdicionDeAsignacion {
  return { abierta: true, origen, ...previo, monto: porAsignarDe(origen), observaciones: '' };
}

/** Lo que queda por asignar del origen después de esta asignación; `null` si el monto no es válido. */
export function quedariaPorAsignar(edicion: EdicionDeAsignacion): string | null {
  const monto = centavosDe(edicion.monto);
  const disponible = edicion.origen ? centavosDe(porAsignarDe(edicion.origen)) : null;
  return monto === null || disponible === null ? null : comoTexto(disponible - monto);
}

/** Lo que falta elegir de a dónde va el costo; `null` si ya está. */
function faltaEnElDestino(edicion: EdicionDeAsignacion): string | null {
  if (edicion.destino === 'ciclo') return edicion.cicloId ? null : 'Elija el ciclo al que se carga el costo.';
  return edicion.localidadId ? null : 'Elija la localidad de la bolsa común.';
}

/** Lo que falta o sobra en el monto; `null` si está bien. */
function faltaEnElMonto(edicion: EdicionDeAsignacion, origen: OrigenElegido): string | null {
  const monto = centavosDe(edicion.monto);
  if (monto === null || monto <= 0) return 'Escriba el monto en quetzales, mayor que cero y con hasta dos decimales.';
  const resto = quedariaPorAsignar(edicion);
  return resto !== null && Number(resto) < 0
    ? `El monto pasa de lo que falta por asignar (${formatearMonto(porAsignarDe(origen))}).`
    : null;
}

/** Lo que falta para poder asignar, en palabras del operador; `null` si ya se puede. */
export function faltaParaAsignar(edicion: EdicionDeAsignacion): string | null {
  if (!edicion.origen) return 'Elija qué se asigna.';
  const destino = faltaEnElDestino(edicion);
  if (destino) return destino;
  if (!edicion.rubroId) return 'Elija el rubro del costo (semilla, fletes, arrendamiento…).';
  return faltaEnElMonto(edicion, edicion.origen);
}

/** De dónde viene lo que se asigna, como lo pide el servidor. */
const origenParaElServidor = (origen: OrigenElegido): Pick<DatosDeAsignacion, 'origen' | 'origenId'> =>
  origen.tipo === 'linea'
    ? { origen: 'linea_de_compra', origenId: origen.linea.lineaId }
    : { origen: 'movimiento_bancario', origenId: origen.movimiento.movimientoId };

/** Lo que se manda al servidor; el destino que no se eligió viaja vacío. */
export function datosDeAsignacion(edicion: EdicionDeAsignacion): DatosDeAsignacion {
  const { origen, rubroId } = edicion;
  if (!origen || !rubroId) throw new Error('Falta elegir el origen y el rubro.');
  const esCiclo = edicion.destino === 'ciclo';
  return {
    ...origenParaElServidor(origen),
    cicloId: esCiclo ? edicion.cicloId : null,
    localidadId: esCiclo ? null : edicion.localidadId,
    rubroId,
    monto: comoTexto(centavosDe(edicion.monto) ?? 0),
    observaciones: edicion.observaciones.trim() || null,
  };
}

/** El destino de esta asignación, para ofrecerlo de entrada en la siguiente. */
export const destinoDe = ({ destino, cicloId, localidadId, rubroId }: EdicionDeAsignacion): DestinoRecordado => ({
  destino,
  cicloId,
  localidadId,
  rubroId,
});
