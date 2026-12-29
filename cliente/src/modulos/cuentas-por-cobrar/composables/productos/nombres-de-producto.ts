/** Cómo se nombran el tipo y la forma de descargar de un producto según lo que la empresa usa. Sin Vue. */
import type { TipoDeProducto } from '../../servicios/productos.api';
import { AYUDA_DE_TIPO, OPCIONES_DE_DESCARGA, OPCIONES_DE_TIPO } from './edicion-de-producto';

const CON_RECETA = 'Se hace aquí (con receta)';

/** Con Recetas y producción, «Platillo» es «Se hace aquí (con receta)»; la clave guardada no cambia. */
export function conNombresDeReceta(tipos: Record<string, string>, conReceta: boolean): Record<string, string> {
  return conReceta && 'platillo' in tipos ? { ...tipos, platillo: CON_RECETA } : tipos;
}

export const nombresDeTipo = (conReceta: boolean): Record<string, string> =>
  conNombresDeReceta(OPCIONES_DE_TIPO, conReceta);

export function ayudaDeTipo(tipo: TipoDeProducto, conReceta: boolean): string {
  if (tipo !== 'platillo') return AYUDA_DE_TIPO[tipo];
  return conReceta
    ? 'Lo que se prepara aquí: se descuenta lo ya hecho o, al venderlo, los ingredientes de su receta.'
    : 'Un platillo de menú: al vender se descuenta la existencia del artículo.';
}

export const preguntaDeDescarga = (conReceta: boolean): string => (conReceta ? '¿Cuándo lo hace?' : 'Al vender');

export const nombresDeDescarga = (conReceta: boolean): Record<string, string> =>
  conReceta ? { existencia: 'Antes, y sale de bodega', receta: 'Al momento de venderlo' } : OPCIONES_DE_DESCARGA;
