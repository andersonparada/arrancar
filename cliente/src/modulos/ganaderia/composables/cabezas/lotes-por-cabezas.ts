import type { Lote } from '../../servicios/lotes.api';
import { categoriasDeLotes, nombreDeCategoria } from '../animales/textos-de-animales';
import type { Especie } from '../especies';

/** Las especies que se pueden llevar por cabezas; las aves, solo así. */
const CON_CABEZAS: readonly Especie[] = ['porcino', 'ovino', 'caprino', 'ave'];

export const admiteCabezas = (especies: readonly Especie[]): boolean =>
  especies.some((especie) => CON_CABEZAS.includes(especie));

export const especieConCabezas = (especie: Especie): boolean => CON_CABEZAS.includes(especie);

export const esPorCabezas = (lote: Pick<Lote, 'manejo'>): boolean => lote.manejo === 'por_cabezas';

/** «1 cabeza» o «12 cabezas». */
export const textoDeCabezas = (cantidad: number): string => `${cantidad} ${cantidad === 1 ? 'cabeza' : 'cabezas'}`;

/** Lo escrito como número entero de cabezas; `null` si está mal. Vacío vale 0. */
export function cabezasEscritas(texto: string): number | null {
  const limpio = texto.trim();
  if (!limpio) return 0;
  return /^\d{1,7}$/.test(limpio) && Number(limpio) <= 1_000_000 ? Number(limpio) : null;
}

/** Los lotes abiertos que se llevan por cabezas, por nombre. */
export const lotesPorCabezas = <T extends Pick<Lote, 'manejo' | 'nombre' | 'estado'>>(lotes: readonly T[]): T[] =>
  lotes
    .filter((lote) => esPorCabezas(lote) && lote.estado === 'abierto')
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

export const opcionesDeLotesPorCabezas = (lotes: readonly Lote[]) =>
  lotes.map((lote) => ({
    valor: lote.id as string | null,
    texto: `${lote.nombre} · ${lote.localidadNombre} (${textoDeCabezas(lote.cabezas)})`,
  }));

/** Todas las categorías que puede tener un lote de la especie, por nombre. */
export const opcionesDeCategorias = (especie: Especie) =>
  categoriasDeLotes([especie]).map((valor) => ({ valor, texto: nombreDeCategoria(valor) }));

/** Las categorías que hoy tienen cabezas en el lote, con cuántas quedan. */
export const opcionesDeSaldos = (saldos: readonly { categoria: string; cabezas: number }[]) =>
  saldos
    .filter((saldo) => saldo.cabezas > 0)
    .map(({ categoria, cabezas }) => ({
      valor: categoria,
      texto: `${nombreDeCategoria(categoria)} (quedan ${cabezas})`,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** La categoría que no hay que preguntar: la única con cabezas. */
export function categoriaUnica(saldos: readonly { categoria: string; cabezas: number }[]): string | null {
  const conCabezas = saldos.filter((saldo) => saldo.cabezas > 0);
  return conCabezas.length === 1 ? conCabezas[0]!.categoria : null;
}

/** Lo que dice de quién son unas cabezas. */
export interface DuenoDeCabezas {
  propiedad?: string | null;
  propietarioId?: string | null;
  propietario?: string | null;
  porcentajePropio?: string | null;
}

/** Con tercero registrado en ambos, por su id; si a uno le falta, por el nombre. */
const mismoTercero = (a: DuenoDeCabezas, b: DuenoDeCabezas): boolean =>
  a.propietarioId && b.propietarioId
    ? a.propietarioId === b.propietarioId
    : (a.propietario ?? null) === (b.propietario ?? null);

/** Mismo dueño y porcentaje: con tercero registrado en ambos se comparan los ids; si a uno le falta, el nombre. */
export function mismoDueno(a: DuenoDeCabezas, b: DuenoDeCabezas): boolean {
  return (
    (a.propiedad ?? 'propio') === (b.propiedad ?? 'propio') &&
    mismoTercero(a, b) &&
    Number(a.porcentajePropio ?? 0) === Number(b.porcentajePropio ?? 0)
  );
}

/** Los lotes que pueden recibir cabezas de otro: misma finca, especie y dueño. El propio va primero (otra categoría). */
export function destinosDePaso(origen: Lote, lotes: readonly Lote[]): Lote[] {
  return lotesPorCabezas(lotes)
    .filter((l) => l.localidadId === origen.localidadId && l.especie === origen.especie && mismoDueno(l, origen))
    .sort((a, b) => Number(b.id === origen.id) - Number(a.id === origen.id));
}
