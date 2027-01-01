import { formatearCantidad, formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { Lote } from '../../servicios/lotes.api';
import { sinCeros } from '../cantidades';
import type { Cuadre } from './lote-de-varios';
import type { Aprovechamiento } from './que-paso';

/** Con los decimales de la empresa, como el resto de las cantidades. */
export const cifra = (valor: string | number): string => formatearCantidad(valor);

export const cantidadCon = (cantidad: string, unidad: string): string =>
  `${formatearCantidadDeInventario(sinCeros(cantidad))} ${unidad}`;

/** El pie de «Hice un lote»: cómo va cuadrando lo que se escribe. */
export function textoDelCuadre(cuadre: Cuadre): string {
  if (cuadre.forma === 'materia') {
    return `${cifra(cuadre.porUnidad)} ${cuadre.materia} por cada ${cuadre.unidad} de ${cuadre.producto}`;
  }
  const { entro, salio, merma, porcentaje } = cuadre;
  const falta = merma > 0 ? ` · Merma y lo que se botó ${cifra(merma)} (${cifra(100 - porcentaje)} %)` : '';
  return `Entró ${cifra(entro)} · Salió ${cifra(salio)} (libras)${falta}`;
}

export const textoDeExceso = ({ entro, salio }: Extract<Cuadre, { forma: 'peso' }>): string =>
  `Salieron ${cifra(salio)} libras y solo entraron ${cifra(entro)}. Revise los pesos.`;

/** «Aprovechó 88 %; lo normal es 95 %». */
export function tituloDeAprovechamiento(
  { forma, obtenido, normal }: Aprovechamiento,
  nombres: { materia: string; producto: string },
): string {
  if (forma === 'porcentaje') return `Aprovechó ${cifra(obtenido)} %; lo normal es ${cifra(normal)} %`;
  const cada = `${nombres.materia} por cada ${nombres.producto}`;
  return `Usó ${cifra(obtenido)} ${cada}; lo normal son ${cifra(normal)}`;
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

/** Con materia que no se pesa: cuánta llevó una unidad del primer producto principal. */
function porUnidad({ productos, consumos }: Lote): Resumen | null {
  const primero = productos?.find((p) => p.clase === 'principal');
  const materia = consumos.find((c) => c.esBase);
  if (!primero || !materia) return null;
  const salieron = Number(primero.cantidadBuena) + Number(primero.cantidadDanada);
  const usada = cantidadCon(materia.cantidadUsada, materia.unidadNombre);
  return {
    grande: `${cifra(Number(materia.cantidadUsada) / salieron)} ${materia.unidadNombre} por cada ${primero.unidadNombre}`,
    detalle: `De ${primero.articuloNombre}: se usaron ${usada} de ${materia.articuloNombre}.`,
  };
}

/** Lo aprovechado de la ficha: en libras o, si no todo se pesa, por unidad del primer principal. */
export const resumenDeAprovechamiento = (lote: Lote): Resumen | null =>
  lote.pesos ? enLibras(lote.pesos) : porUnidad(lote);
