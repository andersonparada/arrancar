import { anioConNumero } from '@/modulos/core/utilidades/numero-con-anio';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Cosecha, RenglonDeCosecha } from '../../servicios/cosechas.api';
import { METODOS_DE_MEDICION } from './medicion-de-cosecha';
import { parcelaAnotada, SIN_PARCELA_ANOTADA, type PedirParcela } from './parcela-de-la-cosecha';

/** El número que ve el operador: «2026-3» para la cosecha 3 del año. */
export const numeroDeCosecha = (cosecha: Pick<Cosecha, 'anio' | 'numero'>): string =>
  anioConNumero(cosecha.anio, cosecha.numero);

/** El título de la tarjeta: la cosecha y su número. */
export const tituloDeCosecha = (cosecha: Cosecha): string => `Cosecha ${numeroDeCosecha(cosecha)}`;

/** Un producto en pocas palabras: «Maíz (Primera) 25», con la calidad si la tiene. */
export function productoEnUnaLinea(renglon: RenglonDeCosecha): string {
  const calidad = renglon.calidad ? ` (${renglon.calidad})` : '';
  return `${renglon.articuloNombre}${calidad} ${formatearCantidad(renglon.cantidad)}`;
}

/** Los productos en una línea: «Maíz 25, Frijol 2». */
export const productosEnUnaLinea = (renglones: RenglonDeCosecha[]): string =>
  renglones.map(productoEnUnaLinea).join(', ');

/** Cómo se midió un producto: el método, y lo medido antes de la merma si hubo. */
export function medicionDeUnProducto(renglon: RenglonDeCosecha): string {
  const metodo = METODOS_DE_MEDICION[renglon.metodoDeMedicion];
  return renglon.cantidadBruta
    ? `${metodo}: ${formatearCantidad(renglon.cantidadBruta)} medidos, merma normal ${renglon.mermaNormalPct ?? 0} %`
    : metodo;
}

/** La marca de la cosecha anotada con el ciclo ya cerrado: no entra al costo del ciclo aunque se reabra. */
const DETALLE_TRAS_CIERRE: DetalleDeRegistro = {
  etiqueta: 'Recibida tras el cierre',
  valor: 'Fuera del costo del ciclo',
  largo: true,
};

/** Lo que muestra la tarjeta; el costo solo si el servidor lo mandó. */
export function resumenDeCosecha(cosecha: Cosecha, pedir: PedirParcela): DetalleDeRegistro[] {
  const parcela = parcelaAnotada(cosecha, pedir);
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Ciclo', valor: cosecha.cicloCodigo },
    { etiqueta: 'Fecha', valor: formatearFecha(cosecha.fecha) },
    { etiqueta: 'Bodega', valor: cosecha.bodegaNombre },
    { etiqueta: 'Productos', valor: productosEnUnaLinea(cosecha.renglones), largo: true },
  ];
  if (parcela) detalles.push({ etiqueta: 'Parcela', valor: parcela, largo: true });
  if (cosecha.costoTotal !== null) detalles.push({ etiqueta: 'Costo', valor: formatearMonto(cosecha.costoTotal) });
  if (cosecha.avisoDeCarencia)
    detalles.push({ etiqueta: 'Aviso', valor: 'Antes de la carencia de un insumo', largo: true });
  if (cosecha.recibidaTrasCierre) detalles.push(DETALLE_TRAS_CIERRE);
  if (cosecha.estado === 'anulada')
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: cosecha.motivoDeAnulacion ?? '—', largo: true });
  return detalles;
}

/** La parcela como primera frase: «Parcela: A · La Vega. » o «Sin parcela anotada. »; vacía si no hay qué decir. */
export function fraseDeParcela(cosecha: Cosecha, pedir: PedirParcela): string {
  const parcela = parcelaAnotada(cosecha, pedir);
  if (!parcela) return '';
  return parcela === SIN_PARCELA_ANOTADA ? `${parcela}. ` : `Parcela: ${parcela}. `;
}

/** Lo que se le dice al operador antes de anular: qué pasa con lo que entró a la bodega y con el costo. */
export function resumenDeAnulacionDeCosecha(cosecha: Cosecha, pedir: PedirParcela): string {
  const parcela = fraseDeParcela(cosecha, pedir);
  const costo =
    cosecha.costoTotal === null
      ? ''
      : ` y el ciclo recupera el costo de ${formatearMonto(cosecha.costoTotal)} que había pasado al inventario`;
  return (
    `${parcela}La cosecha ${numeroDeCosecha(cosecha)} del ${formatearFecha(cosecha.fecha)} queda anulada: ` +
    `lo que entró a la bodega ${cosecha.bodegaNombre} (${productosEnUnaLinea(cosecha.renglones)}) sale de ella${costo}. ` +
    'No se borra: sigue en el historial con su motivo.'
  );
}
