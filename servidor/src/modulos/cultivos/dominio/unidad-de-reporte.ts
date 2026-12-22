import { aCentesimasDeM2, type FactoresDeSuperficie, type UnidadDeSuperficie } from './superficie.js';

/** La unidad de superficie en que un reporte muestra costos y rendimientos (la que la empresa eligió en Parcelas). */
export interface UnidadDeReporte {
  unidad: UnidadDeSuperficie;
  /** Como se lee en un título: «manzana». */
  nombre: string;
  /** Como se lee junto a una cifra: «mz». */
  abreviatura: string;
  /** Cuántos m² tiene la unidad, con seis decimales (exacto: sale de enteros). */
  m2PorUnidad: string;
  esHectarea: boolean;
}

const NOMBRES: Readonly<Partial<Record<UnidadDeSuperficie, { nombre: string; abreviatura: string }>>> = {
  manzana: { nombre: 'manzana', abreviatura: 'mz' },
  hectarea: { nombre: 'hectárea', abreviatura: 'ha' },
  cuerda: { nombre: 'cuerda', abreviatura: 'cuerda' },
  m2: { nombre: 'metro cuadrado', abreviatura: 'm²' },
  vara_cuadrada: { nombre: 'vara cuadrada', abreviatura: 'vara²' },
  caballeria: { nombre: 'caballería', abreviatura: 'caballería' },
};

/** Diez mil unidades dan los m² con la exactitud de las centésimas: de ahí salen los seis decimales. */
const CANTIDAD_DE_MUESTRA = '10000';
const DECIMALES = 6;

/** Un entero como texto con seis decimales: `6987` → `"0.006987"`. */
function conSeisDecimales(entero: number): string {
  const digitos = String(entero).padStart(DECIMALES + 1, '0');
  return `${digitos.slice(0, -DECIMALES)}.${digitos.slice(-DECIMALES)}`;
}

/**
 * La unidad de los reportes con los m² que mide, según los factores de Parcelas de la empresa.
 * @throws SuperficieInvalida o UnidadSinVarasDeCuerda si los factores no sirven para la unidad.
 */
export function unidadDeReporte(
  unidad: UnidadDeSuperficie,
  factores: FactoresDeSuperficie,
  varasPorLadoDeCuerda: number,
): UnidadDeReporte {
  const centesimas = aCentesimasDeM2(
    CANTIDAD_DE_MUESTRA,
    { unidad, varasPorLadoDeCuerda: unidad === 'cuerda' ? varasPorLadoDeCuerda : null },
    factores,
  );
  const { nombre, abreviatura } = NOMBRES[unidad] ?? { nombre: unidad, abreviatura: unidad };
  return { unidad, nombre, abreviatura, m2PorUnidad: conSeisDecimales(centesimas), esHectarea: unidad === 'hectarea' };
}
