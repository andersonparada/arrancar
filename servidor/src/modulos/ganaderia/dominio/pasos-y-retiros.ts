import {
  AnulacionSinRetiro,
  PasoAntesDeUnaAplicacion,
  PasoSinRetiro,
  SalidaAntesDeUnaAplicacion,
} from './errores-de-movimientos.js';
import type { PropiedadesDeMovimiento } from './movimiento-de-lote.js';
import { saldoAl } from './saldo-diario.js';

/**
 * El retiro de carne (y el de huevos, en aves) viaja con las cabezas solo al momento de pasarlas: estas reglas impiden que una fecha atrasada lo
 * deje atrás. `libro` son los movimientos vigentes de un lote.
 */

/** Lo que las aplicaciones de un producto en un día dicen haber tratado. */
export interface Tratamiento {
  fecha: string;
  cabezas: number;
}

interface Retirada {
  fecha: string;
  cabezas: number;
}

/** La primera aplicación posterior a `fecha` para la que, sin esas cabezas, el lote no tendría las tratadas. */
const sinCubrir = (
  libro: readonly PropiedadesDeMovimiento[],
  tratamientos: readonly Tratamiento[],
  { fecha, cabezas }: Retirada,
): Tratamiento | undefined =>
  tratamientos.find((t) => t.fecha > fecha && saldoAl(libro, t.fecha) - cabezas < t.cabezas);

const contexto = ({ fecha, cabezas }: Tratamiento) => ({ fecha, cabezas });

/**
 * @throws PasoAntesDeUnaAplicacion si sin esas cabezas el lote no tendría las tratadas el día de una aplicación
 *   posterior al paso (la del mismo día viaja con ellas).
 */
export function exigirCabezasTratadas(
  libro: readonly PropiedadesDeMovimiento[],
  tratamientos: readonly Tratamiento[],
  paso: Retirada,
): void {
  const falta = sinCubrir(libro, tratamientos, paso);
  if (!falta) return;
  throw new PasoAntesDeUnaAplicacion(
    `El ${falta.fecha} se aplicó un producto a ${falta.cabezas} cabezas de este lote y, con este paso, ese día no las tendría. ` +
      `Use una fecha desde el ${falta.fecha}, o anule la aplicación, anote el paso y vuelva a anotarla.`,
    contexto(falta),
  );
}

/**
 * La carne de cabezas que salen con fecha anterior a una aplicación se iría sin su retiro.
 * @throws SalidaAntesDeUnaAplicacion si sin ellas el lote no tendría las tratadas ese día.
 */
export function exigirSalidaSinAplicacionPosterior(
  libro: readonly PropiedadesDeMovimiento[],
  tratamientos: readonly Tratamiento[],
  salida: Retirada,
): void {
  const falta = sinCubrir(libro, tratamientos, salida);
  if (!falta) return;
  throw new SalidaAntesDeUnaAplicacion(
    `El ${falta.fecha} se aplicó un producto a ${falta.cabezas} cabezas de este lote y, con esta salida, ese día no las tendría. ` +
      'Revise la fecha; si la de la aplicación está mal, anúlela primero.',
    contexto(falta),
  );
}

/**
 * Anular la entrada de cabezas que venían de otro lote las devuelve sin lo que se les aplicó aquí. `quedan` es el libro
 * sin lo que se anula; `tratamientos`, desde la fecha de la entrada (la de ese día ya las incluye).
 * @throws AnulacionSinRetiro si sin ellas el lote no tendría las tratadas.
 */
export function exigirAnulacionSinPerderRetiro(
  quedan: readonly PropiedadesDeMovimiento[],
  tratamientos: readonly Tratamiento[],
): void {
  const falta = tratamientos.find((t) => saldoAl(quedan, t.fecha) < t.cabezas);
  if (!falta) return;
  throw new AnulacionSinRetiro(
    `El ${falta.fecha} se aplicó un producto a ${falta.cabezas} cabezas del lote que las recibió y, sin las que se anulan, ` +
      'no las tendría: volverían sin su retiro. Anule primero la aplicación.',
    contexto(falta),
  );
}

const SALIDAS_A_OTRO_LOTE: ReadonlySet<string> = new Set(['paso_salida', 'traslado_salida']);
const ENTRADAS_DE_OTRO_LOTE: ReadonlySet<string> = new Set(['paso_entrada', 'traslado_entrada']);

/** Las salidas de `desde` a `hasta` que se llevaron cabezas a **otro** lote. */
export function salidasAOtroLote(
  libro: readonly PropiedadesDeMovimiento[],
  { desde, hasta }: { desde: string; hasta: string },
): PropiedadesDeMovimiento[] {
  const delMismoLote = new Set(libro.filter((m) => ENTRADAS_DE_OTRO_LOTE.has(m.tipo)).map((m) => m.parId));
  return libro.filter(
    (m) => SALIDAS_A_OTRO_LOTE.has(m.tipo) && !delMismoLote.has(m.parId) && m.fecha >= desde && m.fecha <= hasta,
  );
}

interface Periodo {
  desde: string;
  hasta: string;
  codigo: string;
  /** Cuál de los retiros que viajan con las cabezas; el de carne si no se dice. */
  deQue?: 'carne' | 'huevos';
  /** Los pares cuyas cabezas ya se llevaron un retiro igual o más largo. */
  cubiertos?: ReadonlySet<string>;
}

/**
 * Un cambio de categoría dentro del mismo lote no cuenta: esas cabezas siguen bajo su retiro.
 * @throws PasoSinRetiro si de `desde` a `hasta` salieron cabezas a otro lote sin un retiro igual o más largo.
 */
export function exigirSinPasosSinRetiro(
  libro: readonly PropiedadesDeMovimiento[],
  { desde, hasta, codigo, deQue = 'carne', cubiertos = new Set() }: Periodo,
): void {
  const paso = salidasAOtroLote(libro, { desde, hasta }).find((m) => !cubiertos.has(m.parId!));
  if (!paso) return;
  throw new PasoSinRetiro(
    `Del lote ${codigo} ya se pasaron ${paso.cabezas} cabezas el ${paso.fecha} y se fueron sin este retiro de ${deQue}. ` +
      'Anule primero ese paso o traslado, anote esto y vuelva a hacerlo.',
    { fecha: paso.fecha, cabezas: paso.cabezas },
  );
}
