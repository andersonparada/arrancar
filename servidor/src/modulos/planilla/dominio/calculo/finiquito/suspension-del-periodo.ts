import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { conSueldoEn } from './salario-por-fecha.js';
import { saldoQueCubre, type AporteDelSaldo } from './saldo-inicial.js';
import { diasSuspendidos, fechasSuspendidas, type ReglaDeSuspension } from './suspensiones.js';
import { diasDeLosRangos, rangosLaborados } from './tiempo-laborado.js';
import type { EntradaDeFiniquito } from './tipos.js';

const DIVISOR_DEL_SEPTIMO = 6;

/** Cómo se cuentan los días suspendidos de esta relación: su divisor del séptimo y cuándo cobraba sueldo fijo. */
export const reglaDeSuspension = (entrada: EntradaDeFiniquito): ReglaDeSuspension => ({
  divisorDelSeptimo: entrada.configuracion.divisorDelSeptimo ?? DIVISOR_DEL_SEPTIMO,
  conSueldo: (fecha) => conSueldoEn(entrada, fecha),
  asuetos: new Set(entrada.asuetos),
});

/** Las fechas suspendidas sin pago de la persona: las mismas que cuenta S. */
export const suspendidasDe = (entrada: EntradaDeFiniquito): ReadonlySet<string> =>
  fechasSuspendidas(entrada.anotaciones ?? [], reglaDeSuspension(entrada));

/** S de unos rangos. */
const suspendidosAnotados = (entrada: EntradaDeFiniquito, rangos: readonly Periodo[]): number =>
  diasSuspendidos(entrada.anotaciones ?? [], { ...reglaDeSuspension(entrada), rangos });

export interface SuspensionDelPeriodo {
  /** S: los días suspendidos del período, nunca más que los laborados. */
  dias: number;
  /** El período usa el saldo inicial y nadie declaró sus días suspendidos hasta el corte. */
  sinDeclarar: boolean;
}

interface DatosDeLaSuspension {
  prestacion: 'aguinaldo' | 'bono_14';
  laborados: readonly Periodo[];
  saldo: AporteDelSaldo | null;
}

/** Lo que el saldo inicial declaró de suspensiones para este período; `undefined` si no usa el saldo. */
function declaradosAlCorte(
  entrada: EntradaDeFiniquito,
  { prestacion, saldo }: DatosDeLaSuspension,
): string | null | undefined {
  const declarado = saldoQueCubre(entrada);
  if (declarado === null || saldo === null || saldo.cerrado) return undefined;
  const dias = prestacion === 'aguinaldo' ? declarado.diasSuspendidosDesdeDic : declarado.diasSuspendidosDesdeJul;
  return dias ?? null;
}

/** Los días suspendidos del período: hasta el corte, los declarados en el saldo; después, los anotados. */
export function suspensionDelPeriodo(entrada: EntradaDeFiniquito, datos: DatosDeLaSuspension): SuspensionDelPeriodo {
  const declarados = declaradosAlCorte(entrada, datos);
  const corte = declarados === undefined ? null : datos.saldo!.fechaDeCorte;
  const rangos = datos.laborados.flatMap(({ desde, hasta }) => {
    const inicio = corte !== null && corte >= desde ? sumarDias(corte, 1) : desde;
    return inicio <= hasta ? [{ desde: inicio, hasta }] : [];
  });
  const anotados = suspendidosAnotados(entrada, rangos);
  // Un saldo guardado con decimales cuenta el día completo: el motor solo opera con días enteros.
  const suspendidos = Math.ceil(anotados + Number(declarados ?? 0));
  const dias = Math.min(suspendidos, diasDeLosRangos(datos.laborados));
  return { dias, sinDeclarar: declarados === null };
}

/**
 * D y S de un tramo de la ventana de las vacaciones: los días de relación y, de ellos, los suspendidos. No usa los días
 * declarados en el saldo inicial: el promedio que declara ya es diario.
 */
export function suspensionDelTramo(entrada: EntradaDeFiniquito, tramo: Periodo): { dias: number; suspendidos: number } {
  const laborados = rangosLaborados(tramo, entrada.cadena);
  return { dias: diasDeLosRangos(laborados), suspendidos: suspendidosAnotados(entrada, laborados) };
}
