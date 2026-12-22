import type { DetalleDelPrecioDeCosecha, PropuestaDeCierre } from '../../servicios/cierres.api';
import type { DatoQueFalta } from './dato-que-falta';

export type OrigenDelPrecio = 'cosecha' | 'anotado' | 'catalogo';

/** De dónde sale cada precio, dicho como se lee junto al producto. */
export const TEXTO_DEL_ORIGEN: Record<OrigenDelPrecio, string> = {
  cosecha: 'de la cosecha',
  anotado: 'anotado al cerrar',
  catalogo: 'del catálogo',
};

/**
 * Un producto con el precio que usa el cierre. El de la cosecha solo se lee (se corrige en la cosecha); el anotado y el
 * del catálogo valúan los renglones sin precio copiado y se editan. Un producto con renglones de las dos clases sale dos veces.
 */
export interface PrecioDeLaVentana {
  articuloId: string;
  nombre: string;
  origen: OrigenDelPrecio;
  /** El precio vigente que mandó el servidor (en la cosecha, el promedio ponderado); nulo sin `costos.ver` o si el catálogo no lo tiene. */
  precio: string | null;
  /** La unidad base del producto; nula solo mientras el servidor no la ha mandado. */
  unidad: string | null;
  cosecha: DetalleDelPrecioDeCosecha | null;
  editable: boolean;
}

const precioPedido = (pedido: Extract<DatoQueFalta, { tipo: 'precio' }>) => ({
  ...{ articuloId: pedido.articuloId, origen: 'catalogo' as const },
  nombre: pedido.producto,
  unidad: pedido.unidad,
});

/** Cada fila es de un producto y de una clase: la de la cosecha (solo lectura) o la editable. */
export const llaveDelPrecio = (precio: Pick<PrecioDeLaVentana, 'articuloId' | 'origen'>): string =>
  `${precio.articuloId}|${precio.origen === 'cosecha' ? 'cosecha' : 'editable'}`;

type FilaParcial = Partial<PrecioDeLaVentana> & Pick<PrecioDeLaVentana, 'articuloId' | 'origen'>;

/**
 * El nombre que se usa cuando de un producto no se conoce el suyo: el del cultivo del ciclo con su papel, que se supone
 * el principal si no se sabe otro. Nunca un «Producto» suelto.
 */
export const nombreDeRespaldo = (cultivo: string, papel = 'principal'): string => `${cultivo} (${papel})`;

/** Arma las filas por llave: lo que falta de cada una se completa con el nombre y la unidad que se conocen del artículo. */
function filasDeLaVentana(
  nombres: Record<string, string>,
  entrada: { unidades: ReadonlyMap<string, string>; respaldo: string },
) {
  const { unidades, respaldo } = entrada;
  const filas = new Map<string, PrecioDeLaVentana>();
  const poner = (precio: FilaParcial) =>
    filas.set(llaveDelPrecio(precio), {
      ...{ precio: null, unidad: unidades.get(precio.articuloId) ?? null, cosecha: null },
      ...{ nombre: nombres[precio.articuloId] ?? respaldo, editable: precio.origen !== 'cosecha' },
      ...precio,
    });
  return { filas, poner };
}

/**
 * Los precios que se muestran: todos los de la propuesta, más los artículos que ya tienen algo escrito (para que un
 * recálculo no les quite el campo a media cifra) y el que el servidor pidió. Ordenados por nombre de producto.
 */
export function preciosDeLaVentana(entrada: {
  propuesta: PropuestaDeCierre | null;
  anotados: Record<string, string>;
  nombres: Record<string, string>;
  /** El nombre del cultivo del ciclo, para rotular el producto del que no se conoce el nombre. */
  cultivo: string;
  pedido: DatoQueFalta | null;
}): PrecioDeLaVentana[] {
  const { propuesta, anotados, nombres, pedido } = entrada;
  const delServidor = propuesta?.preciosDeReferencia ?? [];
  const unidades = new Map(delServidor.map((p) => [p.articuloId, p.unidad]));
  const { filas, poner } = filasDeLaVentana(nombres, { unidades, respaldo: nombreDeRespaldo(entrada.cultivo) });
  for (const id of Object.keys(anotados)) poner({ articuloId: id, origen: 'anotado' });
  if (pedido?.tipo === 'precio') poner(precioPedido(pedido));
  for (const { articuloNombre, ...resto } of delServidor) poner({ ...resto, nombre: articuloNombre });
  return [...filas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.origen.localeCompare(b.origen));
}

/** Las dos formas de escribir que el texto necesita; se pasan para que la regla no dependa del formato de la empresa. */
export interface FormatosDelPrecio {
  monto: (valor: string) => string;
  fecha: (valor: string) => string;
}

/**
 * Cómo se lee el precio de la cosecha: «De la cosecha: Q x por [unidad], promedio de n cosechas (de Q a a Q b; la
 * última, Q c el [fecha])». Con una sola cosecha, o con todas al mismo precio, no hay rango que contar.
 */
export function textoDelPrecioDeCosecha(precio: PrecioDeLaVentana, formato: FormatosDelPrecio): string {
  const { cosecha } = precio;
  const unidad = precio.unidad ?? 'unidad';
  const valor = precio.precio === null ? 'sin precio' : `${formato.monto(precio.precio)} por ${unidad}`;
  if (!cosecha || cosecha.cosechas <= 1) return `De la cosecha: ${valor}`;
  const rango = textoDelRango(cosecha, formato);
  if (rango === null) return `De la cosecha: ${valor}, en ${cosecha.cosechas} cosechas`;
  return `De la cosecha: ${valor}, promedio de ${cosecha.cosechas} cosechas (${rango})`;
}

/** «de Q a a Q b; la última, Q c el [fecha]»; nulo si no hay rango (los precios distintos no se mandan sin `costos.ver`). */
function textoDelRango(cosecha: DetalleDelPrecioDeCosecha, formato: FormatosDelPrecio): string | null {
  const { rango } = cosecha;
  if (!rango) return null;
  const entre = `de ${formato.monto(rango.minimo)} a ${formato.monto(rango.maximo)}`;
  return `${entre}; la última, ${formato.monto(rango.ultimoPrecio)} el ${formato.fecha(cosecha.ultimaFecha)}`;
}
