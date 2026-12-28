import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { saldoQueCubre, type AporteDelSaldo } from './saldo-inicial.js';
import { diasSuspendidos } from './suspensiones.js';
import { diasDeLosRangos } from './tiempo-laborado.js';
import type { EntradaDeFiniquito } from './tipos.js';

const DIVISOR_DEL_SEPTIMO = 6;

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
  const anotados = diasSuspendidos(entrada.anotaciones ?? [], {
    rangos,
    divisorDelSeptimo: entrada.configuracion.divisorDelSeptimo ?? DIVISOR_DEL_SEPTIMO,
  });
  // Un saldo guardado con decimales cuenta el día completo: el motor solo opera con días enteros.
  const suspendidos = Math.ceil(anotados + Number(declarados ?? 0));
  const dias = Math.min(suspendidos, diasDeLosRangos(datos.laborados));
  return { dias, sinDeclarar: declarados === null };
}
