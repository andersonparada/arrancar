import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PrestacionDeFiniquito, SaldoInicialDeFiniquito } from '../../dominio/calculo/finiquito/tipos.js';

type Fila = Record<string, string | number | boolean | null>;

/** El saldo inicial de una persona y lo que la empresa tenía provisionado al corte, en centavos. */
export interface SaldoDeLaPersona {
  saldo: SaldoInicialDeFiniquito;
  provisiones: Record<PrestacionDeFiniquito, number>;
}

const centavos = (fila: Fila, columna: string): number => aCentavos(String(fila[columna] ?? '0'));

const diasDeclarados = (fila: Fila, columna: string): string | null =>
  fila[columna] === null || fila[columna] === undefined ? null : String(fila[columna]);

function saldoDe(fila: Fila): SaldoDeLaPersona {
  return {
    saldo: {
      fechaDeCorte: String(fila['fecha_de_corte']),
      diasDeVacacionesPendientes: String(fila['dias_de_vacaciones_pendientes']),
      diasGozadosACuenta: diasDeclarados(fila, 'dias_gozados_a_cuenta'),
      aguinaldoPagadoDelPeriodo: centavos(fila, 'aguinaldo_pagado_del_periodo'),
      bono14PagadoDelPeriodo: centavos(fila, 'bono14_pagado_del_periodo'),
      aguinaldoPendientePeriodoAnterior: centavos(fila, 'aguinaldo_pendiente_periodo_anterior'),
      bono14PendientePeriodoAnterior: centavos(fila, 'bono14_pendiente_periodo_anterior'),
      ordinarioDesdeDic: centavos(fila, 'ordinario_desde_dic'),
      ordinarioDesdeJul: centavos(fila, 'ordinario_desde_jul'),
      promedioDiarioDeVacaciones: centavos(fila, 'promedio_diario_de_vacaciones'),
      diasSuspendidosDesdeDic: diasDeclarados(fila, 'dias_suspendidos_desde_dic'),
      diasSuspendidosDesdeJul: diasDeclarados(fila, 'dias_suspendidos_desde_jul'),
    },
    provisiones: {
      aguinaldo: centavos(fila, 'provision_aguinaldo'),
      bono_14: centavos(fila, 'provision_bono14'),
      vacaciones: centavos(fila, 'provision_vacaciones'),
    },
  };
}

/**
 * Los saldos iniciales de las personas, de toda la empresa sin limitar por alcance de localidad o grupo
 * (`planilla.saldos_para_finiquito`). Si una persona tiene varios, queda el de la fecha de corte más reciente.
 */
export async function leerSaldosParaFiniquito(
  trabajadorIds: readonly string[],
): Promise<Map<string, SaldoDeLaPersona>> {
  const ids = sql`array[${sql.join(
    trabajadorIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}]::uuid[]`;
  const respuesta = await transaccionEnCurso().execute<Fila>(sql`select * from planilla.saldos_para_finiquito(${ids})`);
  return new Map(respuesta.rows.map((fila) => [String(fila['trabajador_id']), saldoDe(fila)]));
}
