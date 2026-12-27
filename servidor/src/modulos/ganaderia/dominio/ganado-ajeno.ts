import type { Propiedad } from './datos-del-animal.js';
import type { Especie } from './especies.js';

/** Un tramo del ganado de otros: un animal, en una finca, con un propietario y una categoría, y los días que cuentan. */
export interface TramoDeGanadoAjeno {
  animalId: string;
  arete: string | null;
  especie: Especie;
  categoria: string;
  localidadId: string;
  propietarioId: string | null;
  propietario: string | null;
  propiedad: Propiedad;
  porcentajePropio: string | null;
  /** El primer día del tramo completo (no recortado al período). */
  entrada: string;
  /** El primer día que ya no está, o nulo si sigue. */
  salida: string | null;
  /** Los días del período que cuentan: el de entrada sí, el de salida no. */
  dias: number;
}

/** Lo que un animal de otros pasó en una finca con un propietario, con su entrada y su salida. */
export interface AnimalAjeno {
  animalId: string;
  arete: string | null;
  entrada: string;
  salida: string | null;
  cabezasDia: number;
  criasAlPie: number;
}

export interface CabezasDiaDeCategoria {
  categoria: string;
  cabezasDia: number;
}

/** El ganado de otros que estuvo en una finca en el período, por propietario. */
export interface FilaDeGanadoAjeno {
  localidadId: string;
  propietarioId: string | null;
  propietario: string | null;
  propiedad: Propiedad;
  porcentajePropio: string | null;
  /** Las cabezas distintas que estuvieron. */
  cabezas: number;
  /** Los días que cada cabeza estuvo en la finca, sumados (con ellos Ventas y cobros factura el pastaje). */
  cabezasDia: number;
  /** Las cabezas-día entre 30 (con dos decimales). */
  cabezasMes: number;
  /** De las cabezas-día, las de crías al pie: aparte, por si se pactó no cobrar la cría hasta el destete. */
  criasAlPie: number;
  porCategoria: CabezasDiaDeCategoria[];
  animales: AnimalAjeno[];
}

const DIAS_DEL_MES_COMERCIAL = 30;
const CRIAS_AL_PIE: Readonly<Partial<Record<Especie, readonly string[]>>> = {
  bovino: ['ternera', 'ternero'],
  bubalino: ['ternera', 'ternero'],
  ovino: ['cordera', 'cordero'],
  caprino: ['cabrita', 'cabrito'],
};

/** La cría al pie es la que aún no se desteta (la categoría de cría de su especie). */
export const esCriaAlPie = (especie: Especie, categoria: string): boolean =>
  CRIAS_AL_PIE[especie]?.includes(categoria) ?? false;

const aDosDecimales = (valor: number): number => Math.round(valor * 100) / 100;

const llaveDeFila = (t: TramoDeGanadoAjeno): string =>
  [t.localidadId, t.propietarioId ?? '', t.propietario ?? '', t.propiedad, t.porcentajePropio ?? ''].join('|');

/** Une un tramo a lo que ya se sabe del animal: la primera entrada, la salida solo si todos los tramos terminan, y los días. */
function sumarTramo(antes: AnimalAjeno | undefined, tramo: TramoDeGanadoAjeno): AnimalAjeno {
  const cria = esCriaAlPie(tramo.especie, tramo.categoria) ? tramo.dias : 0;
  if (!antes)
    return {
      animalId: tramo.animalId,
      arete: tramo.arete,
      entrada: tramo.entrada,
      salida: tramo.salida,
      cabezasDia: tramo.dias,
      criasAlPie: cria,
    };
  return {
    ...antes,
    entrada: antes.entrada < tramo.entrada ? antes.entrada : tramo.entrada,
    salida: antes.salida === null || tramo.salida === null ? null : mayor(antes.salida, tramo.salida),
    cabezasDia: antes.cabezasDia + tramo.dias,
    criasAlPie: antes.criasAlPie + cria,
  };
}

const mayor = (a: string, b: string): string => (a > b ? a : b);

function animalesDe(tramos: readonly TramoDeGanadoAjeno[]): AnimalAjeno[] {
  const porAnimal = new Map<string, AnimalAjeno>();
  for (const tramo of tramos) porAnimal.set(tramo.animalId, sumarTramo(porAnimal.get(tramo.animalId), tramo));
  return [...porAnimal.values()].sort(
    (a, b) => (a.arete ?? '').localeCompare(b.arete ?? '') || a.entrada.localeCompare(b.entrada),
  );
}

function porCategoriaDe(tramos: readonly TramoDeGanadoAjeno[]): CabezasDiaDeCategoria[] {
  const suma = new Map<string, number>();
  for (const { categoria, dias } of tramos) suma.set(categoria, (suma.get(categoria) ?? 0) + dias);
  return [...suma.entries()]
    .map(([categoria, cabezasDia]) => ({ categoria, cabezasDia }))
    .sort((a, b) => a.categoria.localeCompare(b.categoria));
}

function filaDe(tramos: readonly TramoDeGanadoAjeno[]): FilaDeGanadoAjeno {
  const primero = tramos[0]!;
  const animales = animalesDe(tramos);
  const cabezasDia = tramos.reduce((suma, tramo) => suma + tramo.dias, 0);
  return {
    ...{ localidadId: primero.localidadId, propietarioId: primero.propietarioId, propietario: primero.propietario },
    ...{ propiedad: primero.propiedad, porcentajePropio: primero.porcentajePropio },
    cabezas: animales.length,
    cabezasDia,
    cabezasMes: aDosDecimales(cabezasDia / DIAS_DEL_MES_COMERCIAL),
    criasAlPie: animales.reduce((suma, animal) => suma + animal.criasAlPie, 0),
    porCategoria: porCategoriaDe(tramos),
    animales,
  };
}

/**
 * Agrupa los tramos por finca y propietario (§13): cabezas, cabezas-día y cabezas-mes, el desglose por categoría, las crías al
 * pie aparte y el detalle por animal con su entrada y su salida.
 */
export function armarGanadoAjeno(tramos: readonly TramoDeGanadoAjeno[]): FilaDeGanadoAjeno[] {
  const grupos = new Map<string, TramoDeGanadoAjeno[]>();
  for (const tramo of tramos) grupos.set(llaveDeFila(tramo), [...(grupos.get(llaveDeFila(tramo)) ?? []), tramo]);
  return [...grupos.values()].map(filaDe);
}
