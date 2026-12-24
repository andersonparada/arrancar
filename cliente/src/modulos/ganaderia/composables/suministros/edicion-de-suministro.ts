import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { DatosDeSuministro } from '../../servicios/suministros.api';
import type { ExistenciaParaDescargar } from '../../servicios/referencias-de-inventario.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { cantidadDeDescarga } from '../descarga/edicion-de-descarga';

/** Lo que se escribe para dar alimento a un lote: de qué bodega sale, qué alimento y cuánto. */
export interface EdicionDeSuministro {
  abierta: boolean;
  loteId: string | null;
  fecha: string;
  bodegaId: string | null;
  /** El alimento elegido de lo que hay en la bodega (artículo y, si lo lleva, su lote de inventario). */
  existencia: string | null;
  cantidad: string;
  /** Los kilos totales de lo dado, para la conversión alimenticia; vacío si no se sabe. */
  kilos: string;
  observaciones: string;
}

export const suministroNuevo = (loteId: string | null = null, hoy: string = hoyEnIso()): EdicionDeSuministro => ({
  abierta: false,
  loteId,
  fecha: hoy,
  bodegaId: null,
  existencia: null,
  cantidad: '',
  kilos: '',
  observaciones: '',
});

const clave = (existencia: ExistenciaParaDescargar): string => `${existencia.articuloId}|${existencia.loteId ?? ''}`;

/** La existencia que corresponde a lo elegido, si todavía está en la bodega. */
export const existenciaElegida = (
  existencias: ExistenciaParaDescargar[],
  elegida: string | null,
): ExistenciaParaDescargar | undefined => existencias.find((existencia) => clave(existencia) === elegida);

/** El texto de un alimento en la bodega: su nombre, su lote de inventario y lo que hay. */
export function textoDeAlimento(existencia: ExistenciaParaDescargar): string {
  const lote = existencia.loteCodigo ? `, lote ${existencia.loteCodigo}` : '';
  const hay = formatearCantidadDeInventario(existencia.cantidad, existencia.unidadBaseNombre);
  return `${existencia.articuloNombre}${lote}: hay ${hay}`;
}

/** Los alimentos que hay en la bodega elegida, por nombre. */
export function opcionesDeAlimentos(existencias: ExistenciaParaDescargar[]): OpcionDeRegistro[] {
  const ordenadas = existencias
    .map((existencia) => ({ valor: clave(existencia), texto: textoDeAlimento(existencia) }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [{ valor: null, texto: 'Elija el alimento' }, ...ordenadas];
}

/** Los kilos escritos, como número mayor que cero con hasta dos decimales; `null` si no sirven. */
export function kilosDeSuministro(texto: string): number | null {
  const limpio = sinMiles(texto.trim());
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  return Number(limpio) > 0 ? Number(limpio) : null;
}

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeSuministro(edicion: EdicionDeSuministro): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.loteId) errores.loteId = 'Elija el lote que recibe el alimento.';
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha en que se dio el alimento.';
  if (!edicion.bodegaId) errores.bodegaId = 'Elija la bodega de la que sale.';
  else if (!edicion.existencia) errores.existencia = 'Elija el alimento que se da.';
  if (cantidadDeDescarga(edicion.cantidad) === null)
    errores.cantidad = 'Escriba la cantidad como un número mayor que cero, con hasta 3 decimales.';
  if (edicion.kilos.trim() && kilosDeSuministro(edicion.kilos) === null)
    errores.kilos = 'Escriba los kilos como un número mayor que cero, con hasta 2 decimales, o déjelo vacío.';
  return errores;
}

/** Lo que se manda al servidor; `null` si aún falta algo o el alimento ya no está en la bodega. */
export function datosDeSuministro(
  edicion: EdicionDeSuministro,
  existencias: ExistenciaParaDescargar[],
): DatosDeSuministro | null {
  const alimento = existenciaElegida(existencias, edicion.existencia);
  if (Object.keys(erroresDeSuministro(edicion)).length || !alimento || !edicion.bodegaId) return null;
  return {
    fecha: edicion.fecha,
    articuloId: alimento.articuloId,
    bodegaId: edicion.bodegaId,
    cantidad: sinMiles(edicion.cantidad.trim()),
    kilos: edicion.kilos.trim() ? sinMiles(edicion.kilos.trim()) : null,
    loteId: alimento.loteId,
    observaciones: textoONulo(edicion.observaciones),
  };
}

/** La frase que explica qué va a pasar al guardar, para verla antes de tocar el botón; vacía si falta algo. */
export function resumenDeSuministro(
  edicion: EdicionDeSuministro,
  contexto: { alimento: ExistenciaParaDescargar | undefined; bodega: string | null; lote: string | null },
): string {
  const { alimento, bodega, lote } = contexto;
  if (!alimento || cantidadDeDescarga(edicion.cantidad) === null) return '';
  const cantidad = formatearCantidadDeInventario(sinMiles(edicion.cantidad), alimento.unidadBaseNombre);
  const destino = lote ? ` al lote ${lote}` : ' al lote';
  return `Se darán ${cantidad} de ${alimento.articuloNombre}${destino} y se descontarán de la bodega ${bodega ?? 'elegida'}.`;
}
