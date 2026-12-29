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

/** Lo que se avisa de un artículo que se hace al momento; nulo si no lo es o ya está bien puesto. */
export function avisoDeAlMomento(tipo: TipoDeProducto, seHaceAlMomento: boolean): string | null {
  if (!seHaceAlMomento) return null;
  if (tipo === 'platillo') return 'Ese artículo se hace al momento de venderlo: al vender salen sus ingredientes.';
  return 'Ese artículo se hace al momento de venderlo: elija el tipo «Se hace aquí (con receta)».';
}

/** De un artículo que se hace al momento no hay existencia que descontar: solo cabe la receta. */
export function ajustarAlMomento(edicion: { tipo: TipoDeProducto; descarga: string }, seHaceAlMomento: boolean): void {
  if (seHaceAlMomento && edicion.tipo === 'platillo') edicion.descarga = 'receta';
}
