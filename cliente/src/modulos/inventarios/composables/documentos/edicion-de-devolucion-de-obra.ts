import type { Documento } from '../../servicios/documentos.api';
import type { DatosDeDevolucionDeObra } from '../../servicios/devoluciones-de-obra.api';
import { esCantidadPositiva } from '../compartido/cantidades';
import { fechaDeHoy } from '../compartido/fechas';

export interface RenglonDeDevolucion {
  movimientoDeSalidaId: string;
  articulo: string;
  /** Lo que salió a la obra, para que quien devuelve sepa el tope. */
  salido: string;
  unidad: string;
  /** Lo que vuelve; vacío si ese renglón no se devuelve. */
  cantidad: string;
}

export interface EdicionDeDevolucionDeObra {
  abierta: boolean;
  fecha: string;
  observaciones: string;
  renglones: RenglonDeDevolucion[];
}

/** ¿Se puede devolver parte de este documento? Solo la salida a obra vigente (U-7). */
export const sePuedeDevolver = (documento: Pick<Documento, 'clase' | 'destino' | 'estado'>): boolean =>
  documento.clase === 'salida_por_consumo' &&
  documento.destino === 'obra_de_activo_fijo' &&
  documento.estado === 'vigente';

/** La ventana de devolución con un renglón por cada renglón de la salida, sin cantidad. */
export const devolucionDeObraNueva = (documento: Documento, hoy: string = fechaDeHoy()): EdicionDeDevolucionDeObra => ({
  abierta: true,
  fecha: hoy,
  observaciones: '',
  renglones: documento.renglones.map((renglon) => ({
    movimientoDeSalidaId: renglon.movimientoId,
    articulo: `${renglon.articuloCodigo} · ${renglon.articuloNombre}`,
    salido: String(renglon.cantidad).replace('-', ''),
    unidad: renglon.unidadBaseNombre,
    cantidad: '',
  })),
});

const conCantidad = (edicion: EdicionDeDevolucionDeObra) =>
  edicion.renglones.map((renglon, indice) => ({ renglon, indice })).filter(({ renglon }) => renglon.cantidad.trim());

/** Lo que falta: la fecha, al menos un renglón con cantidad y cada cantidad escrita válida. */
export function erroresDeDevolucionDeObra(edicion: EdicionDeDevolucionDeObra): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la devolución.';
  const escritos = conCantidad(edicion);
  if (!escritos.length) errores.renglones = 'Escriba la cantidad que vuelve de al menos un artículo.';
  for (const { renglon, indice } of escritos) {
    if (!esCantidadPositiva(renglon.cantidad))
      errores[`renglones.${indice}.cantidad`] = 'Escriba una cantidad mayor que cero, con hasta 4 decimales.';
  }
  return errores;
}

/** Lo que se manda: solo los renglones con cantidad, cada uno con su movimiento de salida. */
export const datosDeDevolucionDeObra = (edicion: EdicionDeDevolucionDeObra): DatosDeDevolucionDeObra => ({
  fecha: edicion.fecha,
  observaciones: edicion.observaciones.trim() || null,
  renglones: conCantidad(edicion).map(({ renglon }) => ({
    movimientoDeSalidaId: renglon.movimientoDeSalidaId,
    cantidad: renglon.cantidad.trim(),
    unidadId: null,
  })),
});
