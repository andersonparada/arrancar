import type { CausaDeRevision } from './datos-del-dia.js';
import { noSePagaComoExtra } from './errores-de-dia.js';
import { separarHoras } from './partes-del-dia.js';

const CON_HORAS_QUE_SE_PAGAN: ReadonlySet<CausaDeRevision> = new Set([
  'horas_sobre_el_maximo',
  'horas_en_labor_peligrosa',
  'horas_antes_del_limite',
]);

/** Lo que de una labor por hora hace falta para saber qué horas esperan. */
export interface LaborConHoras {
  forma: 'dia' | 'hora' | 'destajo';
  /** Centésimas; nulas en las demás formas. */
  horas: number | null;
  precio: string | null;
  precioPendiente: boolean;
}

/**
 * «Pagar como horas extra» solo sirve para las que pasan del máximo y las de una labor peligrosa; en asueto o descanso
 * el pago lleva recargo y lo decide la oficina aparte (§6.7).
 * @throws DiaNoSePuedeGuardar
 */
export function exigirQueSePagueComoExtra(causa: CausaDeRevision, causasDeLaPersona: CausaDeRevision[]): void {
  if (!CON_HORAS_QUE_SE_PAGAN.has(causa)) {
    throw noSePagaComoExtra('Estas horas no se pueden pagar como extra.');
  }
  if (causasDeLaPersona.includes('descanso_o_asueto')) {
    throw noSePagaComoExtra('Fue día de descanso o asueto y se paga con recargo.');
  }
}

/** Las horas extra de cada labor que siguen esperando: se recortaron desde el final (§6.3). */
export function esperanPorLabor(labores: readonly LaborConHoras[], jornada: number, esperan: number): number[] {
  const { extras } = separarHoras(
    labores.map((labor) => ({ ...labor, seSumaAlDia: false, parte: null })),
    jornada,
  );
  let libres = esperan;
  return extras.reduceRight<number[]>((lista, extra) => {
    const toma = Math.min(extra, libres);
    libres -= toma;
    return [toma, ...lista];
  }, []);
}

/**
 * El precio con que se pagan las horas que esperaban: el de las labores por hora donde quedaron (el mayor, si son dos) o
 * ninguno si se escribieron aparte.
 * @throws DiaNoSePuedeGuardar si a esa labor todavía le falta su precio.
 */
export function precioDeLasHorasQueEsperan(
  labores: readonly LaborConHoras[],
  { jornada, esperan }: { jornada: number; esperan: number },
): string | null {
  const porLabor = esperanPorLabor(labores, jornada, esperan);
  const conHoras = labores.filter((_, i) => porLabor[i]! > 0);
  if (conHoras.some(({ precioPendiente }) => precioPendiente)) {
    throw noSePagaComoExtra('Primero ponga el precio de la labor por hora; mientras tanto no se sabe cuánto pagar.');
  }
  const precios = conHoras.flatMap(({ precio }) => (precio === null ? [] : [precio]));
  return precios.length === 0 ? null : precios.reduce((mayor, p) => (Number(p) > Number(mayor) ? p : mayor));
}
