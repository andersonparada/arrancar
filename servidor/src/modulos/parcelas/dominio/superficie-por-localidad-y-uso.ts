import { centesimasATexto, deCentesimasDeM2, type FactoresDeSuperficie } from './superficie.js';

/** Una parcela hoja (sin subparcelas activas) con su medición vigente a la fecha del reporte, en centésimas de m². */
export interface HojaDeSuperficie {
  localidadId: string;
  localidadNombre: string;
  /** Nulo si la parcela no tenía uso a esa fecha. */
  uso: string | null;
  totalCentesimas: number;
  utilCentesimas: number;
}

/** Una línea del reporte: una localidad con un uso, o el total de la localidad (`uso` nulo y `esTotal`). */
export interface FilaDeSuperficie {
  localidadId: string;
  localidadNombre: string;
  uso: string | null;
  esTotal: boolean;
  parcelas: number;
  totalM2: string;
  utilM2: string;
  totalHa: string;
  utilHa: string;
  totalMz: string;
  utilMz: string;
}

interface Suma {
  parcelas: number;
  total: number;
  util: number;
}

const SIN_USO = 'sin_uso';
const EN_CERO: Suma = { parcelas: 0, total: 0, util: 0 };
const HECTAREAS = { unidad: 'hectarea', varasPorLadoDeCuerda: null } as const;
const MANZANAS = { unidad: 'manzana', varasPorLadoDeCuerda: null } as const;

const sumar = (suma: Suma, hoja: HojaDeSuperficie): Suma => ({
  parcelas: suma.parcelas + 1,
  total: suma.total + hoja.totalCentesimas,
  util: suma.util + hoja.utilCentesimas,
});

type BaseDeFila = Pick<FilaDeSuperficie, 'localidadId' | 'localidadNombre' | 'uso' | 'esTotal'>;

function filaDe(base: BaseDeFila, suma: Suma, factores: FactoresDeSuperficie): FilaDeSuperficie {
  return {
    ...base,
    parcelas: suma.parcelas,
    totalM2: centesimasATexto(suma.total),
    utilM2: centesimasATexto(suma.util),
    totalHa: deCentesimasDeM2(suma.total, HECTAREAS, factores),
    utilHa: deCentesimasDeM2(suma.util, HECTAREAS, factores),
    totalMz: deCentesimasDeM2(suma.total, MANZANAS, factores),
    utilMz: deCentesimasDeM2(suma.util, MANZANAS, factores),
  };
}

function filasDeLaLocalidad(hojas: HojaDeSuperficie[], factores: FactoresDeSuperficie): FilaDeSuperficie[] {
  const { localidadId = '', localidadNombre = '' } = hojas[0] ?? {};
  const porUso = new Map<string, Suma>();
  for (const hoja of hojas) {
    const uso = hoja.uso ?? SIN_USO;
    porUso.set(uso, sumar(porUso.get(uso) ?? EN_CERO, hoja));
  }
  const filas = [...porUso.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([uso, suma]) => filaDe({ localidadId, localidadNombre, uso, esTotal: false }, suma, factores));
  const total = hojas.reduce(sumar, EN_CERO);
  return [...filas, filaDe({ localidadId, localidadNombre, uso: null, esTotal: true }, total, factores)];
}

/** Agrupa por localidad (por nombre) y dentro de cada una por uso, y cierra cada localidad con su total. */
export function agruparSuperficie(hojas: HojaDeSuperficie[], factores: FactoresDeSuperficie): FilaDeSuperficie[] {
  const porLocalidad = new Map<string, HojaDeSuperficie[]>();
  for (const hoja of hojas) porLocalidad.set(hoja.localidadId, [...(porLocalidad.get(hoja.localidadId) ?? []), hoja]);
  const localidades = [...porLocalidad.values()].sort((a, b) =>
    (a[0]?.localidadNombre ?? '').localeCompare(b[0]?.localidadNombre ?? '', 'es'),
  );
  return localidades.flatMap((deLaLocalidad) => filasDeLaLocalidad(deLaLocalidad, factores));
}
