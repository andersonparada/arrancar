import { formatearCantidad, formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { Lote } from '../../servicios/lotes.api';
import { sinCeros } from '../cantidades';
import { enFrase, unidadEnSingular, unidadSegun } from '@/modulos/core/utilidades/unidades';
import type { Cuadre } from './lote-de-varios';
import { usosDe } from './textos-de-lote';
import type { Aprovechamiento } from './que-paso';

/** Con los decimales de la empresa, como el resto de las cantidades. */
export const cifra = (valor: string | number): string => formatearCantidad(valor);

export const cantidadCon = (cantidad: string, unidad: string): string =>
  `${formatearCantidadDeInventario(sinCeros(cantidad))} ${unidadSegun(cantidad, unidad)}`;

/** El pie de «Hice un lote»: cómo va cuadrando lo que se escribe. */
export function textoDelCuadre(cuadre: Cuadre): string {
  if (cuadre.forma === 'materia') {
    const { porUnidad, materia, materiaNombre, unidad, producto } = cuadre;
    const usada = `${cifra(porUnidad)} ${unidadSegun(porUnidad, materia)} de ${enFrase(materiaNombre)}`;
    return `${usada} por cada ${unidadEnSingular(unidad)} de ${enFrase(producto)}`;
  }
  const { entro, salio, merma, porcentaje } = cuadre;
  const falta = merma > 0 ? ` · Merma y lo que se botó ${cifra(merma)} (${cifra(100 - porcentaje)} %)` : '';
  return `Entró ${cifra(entro)} · Salió ${cifra(salio)} (libras)${falta}`;
}

export const textoDeExceso = ({ entro, salio }: Extract<Cuadre, { forma: 'peso' }>): string =>
  `Salieron ${cifra(salio)} libras y solo entraron ${cifra(entro)}. Revise los pesos.`;

/** La materia prima y el primer producto bueno de la receta, con la unidad en que se anota cada uno. */
export interface NombresDeAprovechamiento {
  unidad: string;
  materia: string;
  unidadDeProducto: string;
  producto: string;
}

/** «Aprovechó 88 %; lo normal es 95 %» o «Usó 3.8 litros de leche por cada libra de queso; lo normal son 3.5». */
export function tituloDeAprovechamiento(
  { forma, obtenido, normal }: Aprovechamiento,
  nombres: NombresDeAprovechamiento,
): string {
  if (forma === 'porcentaje') return `Aprovechó ${cifra(obtenido)} %; lo normal es ${cifra(normal)} %`;
  const { unidad, materia, unidadDeProducto, producto } = nombres;
  const cada = `por cada ${unidadEnSingular(unidadDeProducto)} de ${enFrase(producto)}`;
  const usada = `${cifra(obtenido)} ${unidadSegun(obtenido, unidad)} de ${enFrase(materia)}`;
  return `Usó ${usada} ${cada}; lo normal ${normal === 1 ? 'es' : 'son'} ${cifra(normal)}`;
}

/** Los productos de un lote guardado, en una línea: «45 Libra de Lomo, 115 Libra de Primera». */
export function productosEnUnaLinea(productos: NonNullable<Lote['productos']>): string {
  return productos
    .map(
      (p) =>
        `${cantidadCon(String(Number(p.cantidadBuena) + Number(p.cantidadDanada)), p.unidadNombre)} de ${p.articuloNombre}`,
    )
    .join(', ');
}

type Resumen = { grande: string; detalle: string };

function enLibras({ entraron, salieron }: NonNullable<Lote['pesos']>): Resumen {
  const entro = Number(entraron);
  const salio = Number(salieron);
  return {
    grande: `${cifra((salio * 100) / entro)} % aprovechado`,
    detalle: `Entró ${cifra(entro)} libras, salieron ${cifra(salio)}; merma y lo que se botó ${cifra(Math.max(0, entro - salio))}.`,
  };
}

/** La materia prima usada, sumando sus lotes de bodega; nulo si no la hay o viene en unidades que no se suman. */
function materiaUsada(consumos: Lote['consumos']) {
  const suyos = usosDe(consumos.filter((c) => c.esBase));
  const [primera] = suyos;
  if (!primera || suyos.some((uso) => uso.unidad !== primera.unidad)) return null;
  const usadas = suyos.filter((uso) => uso.usada > 0);
  return {
    cantidad: usadas.reduce((suma, uso) => suma + uso.usada, 0) / 10_000,
    unidad: primera.unidad,
    nombres: (usadas.length ? usadas : suyos).map((uso) => uso.nombre).join(' y '),
  };
}

/** Con materia que no se pesa: cuánta llevó una unidad del primer producto principal. */
function porUnidad({ productos, consumos }: Lote): Resumen | null {
  const primero = productos?.find((p) => p.clase === 'principal');
  const materia = materiaUsada(consumos);
  if (!primero || !materia) return null;
  const salieron = Number(primero.cantidadBuena) + Number(primero.cantidadDanada);
  const porCada = materia.cantidad / salieron;
  const nombres = enFrase(materia.nombres);
  return {
    grande: `${cifra(porCada)} ${unidadSegun(porCada, materia.unidad)} de ${nombres} por cada ${unidadEnSingular(primero.unidadNombre)} de ${enFrase(primero.articuloNombre)}`,
    detalle: `${materia.cantidad === 1 ? 'Se usó' : 'Se usaron'} ${cantidadCon(String(materia.cantidad), materia.unidad)} de ${nombres}.`,
  };
}

/** Lo aprovechado de la ficha: en libras o, si no todo se pesa, por unidad del primer principal. */
export const resumenDeAprovechamiento = (lote: Lote): Resumen | null =>
  lote.pesos ? enLibras(lote.pesos) : porUnidad(lote);
