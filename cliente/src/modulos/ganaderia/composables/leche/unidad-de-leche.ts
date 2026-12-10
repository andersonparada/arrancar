import { formatearCantidad } from '@/modulos/core/utilidades/formato';

/**
 * La unidad en que la empresa quiere ver y escribir la leche (`ganaderia.unidades.leche_para_mostrar`). La leche se
 * guarda siempre en litros: la pantalla convierte al mostrar y al enviar.
 */
export interface UnidadDeLeche {
  tipo: 'litro' | 'botella';
  /** Litros que mide una botella (`ganaderia.unidades.litros_por_botella`); en litros vale 1. */
  litrosPorUnidad: number;
}

export const EN_LITROS: UnidadDeLeche = { tipo: 'litro', litrosPorUnidad: 1 };

/** La unidad según la configuración; sin una medida de botella válida se queda en litros. */
export function unidadDeLecheValida(tipo: unknown, litrosPorBotella: unknown): UnidadDeLeche {
  const medida = Number(litrosPorBotella);
  if (tipo !== 'botella' || !Number.isFinite(medida) || medida <= 0) return EN_LITROS;
  return { tipo: 'botella', litrosPorUnidad: medida };
}

const redondear = (valor: number): number => Number(valor.toFixed(2));

/** Cómo se llama la unidad en plural, para etiquetas y mensajes («litros», «botellas»). */
export const nombreDeUnidad = (unidad: UnidadDeLeche): string => (unidad.tipo === 'botella' ? 'botellas' : 'litros');

/** La cantidad de la unidad con su símbolo («12.50 L», «16.67 botellas»); `valor` ya viene en esa unidad. */
export const cantidadDeLeche = (valor: number, unidad: UnidadDeLeche): string =>
  formatearCantidad(valor, unidad.tipo === 'botella' ? 'botellas' : 'L', 2);

/** Litros guardados, como número de la unidad elegida, con dos decimales. */
export const litrosEnUnidad = (litros: string | number, unidad: UnidadDeLeche): number =>
  redondear(Number(litros) / unidad.litrosPorUnidad);

/** Litros guardados, mostrados en la unidad elegida. */
export const mostrarLeche = (litros: string | number, unidad: UnidadDeLeche): string =>
  cantidadDeLeche(litrosEnUnidad(litros, unidad), unidad);

/** Litros guardados, como el texto que se escribe en un campo («12.5»); sin ceros que sobren. */
export const textoEnUnidad = (litros: string | number, unidad: UnidadDeLeche): string =>
  String(litrosEnUnidad(litros, unidad));

/** Una cantidad de la unidad (en centésimas, como se suma en el formulario), convertida a centilitros. */
export const centesimasACentilitros = (centesimas: number, unidad: UnidadDeLeche): number =>
  Math.round(centesimas * unidad.litrosPorUnidad);
