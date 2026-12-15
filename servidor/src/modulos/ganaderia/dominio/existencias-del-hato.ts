import type { Propiedad, Proposito } from './datos-del-animal.js';
import type { Especie } from './especies.js';
import type { TenenciaDeEstablecimiento } from './establecimiento.js';
import { categoriasDe } from './categorias.js';

/** Lo que el hato tenía al final de un día en una finca: de la función `ganaderia.hato_en_fecha`, sin separar potreros. */
export interface CorteDeExistencias {
  localidadId: string;
  especie: Especie;
  categoria: string;
  proposito: Proposito;
  propiedad: Propiedad;
  /** La parte de la empresa, solo en sociedad. */
  porcentajePropio: string | null;
  cabezas: number;
}

export interface FilaDeExistencias extends Omit<CorteDeExistencias, 'localidadId'> {
  localidadId: string;
  localidadNombre: string;
}

export interface ExistenciasDelHato {
  fecha: string;
  /**
   * Cabezas propias: las de las fincas de la empresa (propias o arrendadas) y las que están en la finca de un tercero.
   * El inventario son los activos que la empresa controla, estén donde estén (NIIF para las pymes 34.3, §3.10).
   */
  propias: FilaDeExistencias[];
  enSociedad: FilaDeExistencias[];
  /** De las propias, las que están en la finca de un tercero: ya cuentan en `propias`, no se suman otra vez. */
  enFincaAjena: FilaDeExistencias[];
  /** Ganado de un tercero que está en las fincas de la empresa: no es de la empresa y no entra en su inventario. */
  ajenoEnLaFinca: FilaDeExistencias[];
  /** `propias` incluye lo que está en finca ajena; `enFincaAjena` es el subtotal «de ellas, en finca ajena». */
  totales: { propias: number; enSociedad: number; enFincaAjena: number; ajenoEnLaFinca: number };
  /** Lo dice el encabezado del reporte: Ganadería no valúa el hato mientras no exista la valoración (GA-2). */
  aviso: string;
  soloFincasAsignadas: boolean;
}

export const AVISO_DE_VALOR = 'El valor se calcula fuera del sistema con el método de valuación de la empresa.';

export interface EntradaDeExistencias {
  fecha: string;
  cortes: readonly CorteDeExistencias[];
  /** Cómo tiene la empresa cada finca (propia, arrendada o ajena) y su nombre. */
  fincas: ReadonlyMap<string, { nombre: string; tenencia: TenenciaDeEstablecimiento | null }>;
  soloFincasAsignadas: boolean;
}

const indiceDe = (fila: FilaDeExistencias): number => categoriasDe(fila.especie).indexOf(fila.categoria);

const ordenadas = (filas: FilaDeExistencias[]): FilaDeExistencias[] =>
  filas.sort(
    (a, b) =>
      a.localidadNombre.localeCompare(b.localidadNombre) ||
      a.especie.localeCompare(b.especie) ||
      indiceDe(a) - indiceDe(b) ||
      a.proposito.localeCompare(b.proposito),
  );

const total = (filas: readonly FilaDeExistencias[]): number => filas.reduce((suma, fila) => suma + fila.cabezas, 0);

/** Une los cortes de potreros distintos de la misma finca, categoría, propósito y propiedad. */
function sinPotreros(cortes: readonly CorteDeExistencias[]): CorteDeExistencias[] {
  const unidos = new Map<string, CorteDeExistencias>();
  for (const corte of cortes) {
    const llave = [corte.localidadId, corte.especie, corte.categoria, corte.proposito, corte.propiedad]
      .concat(corte.porcentajePropio ?? '')
      .join('|');
    const antes = unidos.get(llave);
    unidos.set(llave, { ...corte, cabezas: (antes?.cabezas ?? 0) + corte.cabezas });
  }
  return [...unidos.values()];
}

type Grupo = 'propias' | 'enSociedad' | 'enFincaAjena' | 'ajenoEnLaFinca';

/** A qué grupo del reporte va un corte: nunca se mezcla lo de otros con el inventario de la empresa. */
function grupoDe(corte: CorteDeExistencias): Grupo {
  if (corte.propiedad === 'en_sociedad') return 'enSociedad';
  if (corte.propiedad === 'de_tercero') return 'ajenoEnLaFinca';
  return 'propias';
}

function repartir(entrada: EntradaDeExistencias): Record<Grupo, FilaDeExistencias[]> {
  const grupos: Record<Grupo, FilaDeExistencias[]> = {
    propias: [],
    enSociedad: [],
    enFincaAjena: [],
    ajenoEnLaFinca: [],
  };
  for (const corte of sinPotreros(entrada.cortes)) {
    const finca = entrada.fincas.get(corte.localidadId);
    const fila = { ...corte, localidadNombre: finca?.nombre ?? '' };
    grupos[grupoDe(corte)].push(fila);
    if (grupoDe(corte) === 'propias' && finca?.tenencia === 'ajena') grupos.enFincaAjena.push(fila);
  }
  return grupos;
}

/**
 * Las cabezas a una fecha (§13): lo propio por finca, categoría y propósito (con lo que está en finca ajena y su
 * subtotal), y aparte lo que está en sociedad (con su porcentaje) y lo ajeno en la finca.
 */
export function armarExistencias(entrada: EntradaDeExistencias): ExistenciasDelHato {
  const grupos = repartir(entrada);
  return {
    fecha: entrada.fecha,
    propias: ordenadas(grupos.propias),
    enSociedad: ordenadas(grupos.enSociedad),
    enFincaAjena: ordenadas(grupos.enFincaAjena),
    ajenoEnLaFinca: ordenadas(grupos.ajenoEnLaFinca),
    totales: {
      propias: total(grupos.propias),
      enSociedad: total(grupos.enSociedad),
      enFincaAjena: total(grupos.enFincaAjena),
      ajenoEnLaFinca: total(grupos.ajenoEnLaFinca),
    },
    aviso: AVISO_DE_VALOR,
    soloFincasAsignadas: entrada.soloFincasAsignadas,
  };
}
