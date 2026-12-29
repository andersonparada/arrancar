import type { LineaCalculada } from './calculo/salida.js';
import { NATURALEZAS } from './naturalezas.js';
import type { DestinoDeUnaParte, ParteDeLinea } from './reparto/tipos.js';

/**
 * Cómo se reparte el costo de un recibo: un destino (el de la persona o el de una tarjeta del día) con su parte salarial y
 * las cargas (`costos_de_recibo`, §3.14). Es el resumen de las partes de sus líneas.
 */
export interface CostoDeRecibo extends DestinoDeUnaParte {
  /** Las partes del día de esa tarjeta; nulo en lo que es de la persona. */
  jornales: number | null;
  /** Centavos: lo devengado, sin el reintegro de descuentos (no es gasto). */
  salarial: number;
  /** Centavos: los aportes patronales más las provisiones, sin la cuota laboral que asume la empresa. */
  cargas: number;
}

/**
 * A qué columna del costo va cada línea. El reintegro de un descuento devuelve un dinero ya descontado: no es un gasto, como
 * tampoco los descuentos.
 */
function columnaDe({ naturaleza }: LineaCalculada): 'salarial' | 'cargas' | null {
  const definicion = NATURALEZAS[naturaleza];
  if (definicion.tipo === 'ingreso') return 'devuelveDescuento' in definicion ? null : 'salarial';
  return definicion.tipo === 'descuento' ? null : 'cargas';
}

interface PartesDelRecibo {
  /** En el mismo orden que las líneas. */
  partesPorLinea: readonly (readonly ParteDeLinea[])[];
  persona: DestinoDeUnaParte;
  /** Las partes del día de cada tarjeta. */
  jornales: ReadonlyMap<string, number>;
}

/**
 * Las filas del resumen, por tarjeta y destino, que se van creando a medida que llegan sus partes. Lo de la persona puede
 * tener dos: la suya y la de ventas, donde va su comisión (PL-COM).
 */
class Resumen {
  private readonly filas = new Map<string, CostoDeRecibo>();

  constructor(private readonly jornales: ReadonlyMap<string, number>) {}

  filaDe({ monto: _, ...destino }: ParteDeLinea): CostoDeRecibo {
    const { tarjetaId } = destino;
    const jornales = tarjetaId === null ? null : (this.jornales.get(tarjetaId) ?? null);
    const clave = `${tarjetaId}|${destino.destino}`;
    const fila = this.filas.get(clave) ?? { ...destino, jornales, salarial: 0, cargas: 0 };
    this.filas.set(clave, fila);
    return fila;
  }

  todas(): CostoDeRecibo[] {
    return [...this.filas.values()];
  }
}

/**
 * Una fila por tarjeta y la de la persona, que siempre está. La cuota laboral asumida no suma a las cargas, pero su destino
 * tiene fila: el reporte la muestra junto a ella.
 */
export function resumirCostos(
  lineas: readonly LineaCalculada[],
  { partesPorLinea, persona, jornales }: PartesDelRecibo,
): CostoDeRecibo[] {
  const resumen = new Resumen(jornales);
  resumen.filaDe({ ...persona, monto: 0 });
  lineas.forEach((linea, i) => {
    const columna = columnaDe(linea);
    if (columna === null) return;
    const suma = linea.naturaleza !== 'igss_laboral_asumida';
    for (const parte of partesPorLinea[i]!) resumen.filaDe(parte)[columna] += suma ? parte.monto : 0;
  });
  return resumen.todas();
}
