import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { ActivoParaElegir } from '../../servicios/activos-fijos.api';
import type { DestinoDeSalida } from '../../servicios/documentos.api';
import { ETIQUETAS_DE_DESTINO } from '../compartido/etiquetas';

/** Los destinos que ligan la salida a un activo fijo (INV-AF). */
export const esDestinoDeActivoFijo = (destino: DestinoDeSalida): boolean =>
  destino === 'obra_de_activo_fijo' || destino === 'mantenimiento_de_activo_fijo';

/** Solo el gasto y el mantenimiento de un activo llevan concepto de gasto. */
export const llevaConceptoDeGasto = (destino: DestinoDeSalida): boolean =>
  destino === 'gasto' || destino === 'mantenimiento_de_activo_fijo';

/**
 * Los destinos que se ofrecen: el de siempre (gasto con el Libro de compras activo, consumo interno sin él) y, si el
 * usuario ve los activos fijos, obra o uso propio y mantenimiento. Sin ellos no hay nada que elegir.
 */
export function opcionesDeDestino(datos: { conLibroDeCompras: boolean; conActivosFijos: boolean }): OpcionDeRegistro[] {
  const principal: DestinoDeSalida = datos.conLibroDeCompras ? 'gasto' : 'consumo_interno';
  const destinos: DestinoDeSalida[] = [principal];
  if (datos.conActivosFijos) destinos.push('obra_de_activo_fijo');
  if (datos.conActivosFijos && datos.conLibroDeCompras) destinos.push('mantenimiento_de_activo_fijo');
  return destinos.map((destino) => ({ valor: destino as string | null, texto: ETIQUETAS_DE_DESTINO[destino] }));
}

/**
 * Los activos que sirven al destino: a obra o uso propio, los del balance en construcción; a mantenimiento, los que no
 * se han dado de baja (una máquina en uso, un bien de control, una obra).
 */
export function opcionesDeActivos(activos: readonly ActivoParaElegir[], destino: DestinoDeSalida): OpcionDeRegistro[] {
  const sirven = activos.filter((activo) =>
    destino === 'obra_de_activo_fijo'
      ? activo.tipoDeRegistro === 'activo' && activo.estado === 'en_construccion'
      : activo.estado !== 'dado_de_baja',
  );
  const opciones = sirven
    .map((activo) => ({ valor: activo.id as string | null, texto: `${activo.codigo} · ${activo.descripcion}` }))
    .sort((a, b) => (a.texto ?? '').localeCompare(b.texto ?? '', 'es'));
  return [{ valor: null, texto: 'Elija el activo' }, ...opciones];
}
