import { PasoAntesDeUnaAplicacion, PasoSinRetiro } from './errores-de-movimientos.js';
import type { PropiedadesDeMovimiento } from './movimiento-de-lote.js';
import { saldoAl } from './saldo-diario.js';

/**
 * El retiro de carne viaja con las cabezas solo al momento de pasarlas: estas reglas impiden que una fecha atrasada lo
 * deje atrás. `libro` son los movimientos vigentes de un lote.
 */

/** Lo que una aplicación dice haber tratado. */
export interface Tratamiento {
  fecha: string;
  cabezas: number;
}

/**
 * @throws PasoAntesDeUnaAplicacion si sin esas cabezas el lote no tendría las tratadas el día de una aplicación
 *   posterior al paso (la del mismo día viaja con ellas).
 */
export function exigirCabezasTratadas(
  libro: readonly PropiedadesDeMovimiento[],
  tratamientos: readonly Tratamiento[],
  paso: { fecha: string; cabezas: number },
): void {
  const falta = tratamientos.find((t) => t.fecha > paso.fecha && saldoAl(libro, t.fecha) - paso.cabezas < t.cabezas);
  if (!falta) return;
  throw new PasoAntesDeUnaAplicacion(
    `El ${falta.fecha} se aplicó un producto a ${falta.cabezas} cabezas de este lote y, con este paso, ese día no las tendría. ` +
      `Use una fecha desde el ${falta.fecha}, o anule la aplicación, anote el paso y vuelva a anotarla.`,
    { fecha: falta.fecha, cabezas: falta.cabezas },
  );
}

/**
 * Un cambio de categoría dentro del mismo lote no cuenta: esas cabezas siguen bajo su retiro.
 * @throws PasoSinRetiro si de `desde` a `hasta` salieron cabezas a otro lote.
 */
export function exigirSinPasosSinRetiro(
  libro: readonly PropiedadesDeMovimiento[],
  { desde, hasta, codigo }: { desde: string; hasta: string; codigo: string },
): void {
  const delMismoLote = new Set(libro.filter((m) => m.tipo === 'paso_entrada').map((m) => m.parId));
  const paso = libro.find(
    (m) => m.tipo === 'paso_salida' && !delMismoLote.has(m.parId) && m.fecha >= desde && m.fecha <= hasta,
  );
  if (!paso) return;
  throw new PasoSinRetiro(
    `Del lote ${codigo} ya se pasaron ${paso.cabezas} cabezas el ${paso.fecha} y se fueron sin este retiro de carne. ` +
      'Anule primero ese paso, anote esto y vuelva a pasarlas.',
    { fecha: paso.fecha, cabezas: paso.cabezas },
  );
}
