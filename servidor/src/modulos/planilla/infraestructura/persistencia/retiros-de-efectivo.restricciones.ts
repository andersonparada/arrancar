import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'numero'
  | 'forma'
  | 'monto'
  | 'custodio'
  | 'estado'
  | 'sobrante'
  | 'faltante'
  | 'motivoDeFaltante'
  | 'destinoDelFaltante'
  | 'custodioTerceroId'
  | 'movimientoDeDepositoId'
  | 'fechaDeAnulacion'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

/** Las reglas de forma de un retiro de efectivo: sus valores, su estado y lo que cada estado exige. */
export function reglasDeRetiro(t: Columnas) {
  return [
    check('retiros_numero_positivo', sql`${t.numero} > 0`),
    check('retiros_forma_valida', sql`${t.forma} in ('cheque', 'nota_de_debito')`),
    check('retiros_monto_positivo', sql`${t.monto} > 0`),
    check('retiros_custodio_valido', sql`char_length(${t.custodio}) between 3 and 150`),
    check('retiros_estado_valido', sql`${t.estado} in ('abierto', 'liquidado', 'anulado')`),
    ...reglasDeLaLiquidacion(t),
    check(
      'retiros_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null) and (${t.fechaDeAnulacion} is not null) = (${t.motivoDeAnulacion} is not null)`,
    ),
  ];
}

/** Lo que exige liquidar: lo devuelto y lo faltante cuadran con el monto, el faltante lleva motivo, destino y, si se cobra, tercero. */
function reglasDeLaLiquidacion(t: Columnas) {
  return [
    check(
      'retiros_liquidacion_valida',
      sql`${t.sobrante} >= 0 and ${t.faltante} >= 0 and ${t.sobrante} + ${t.faltante} <= ${t.monto}`,
    ),
    check('retiros_abierto_sin_liquidar', sql`${t.estado} = 'liquidado' or (${t.sobrante} = 0 and ${t.faltante} = 0)`),
    check('retiros_deposito_con_sobrante', sql`(${t.sobrante} > 0) = (${t.movimientoDeDepositoId} is not null)`),
    check('retiros_motivo_con_faltante', sql`(${t.faltante} > 0) = (${t.motivoDeFaltante} is not null)`),
    check('retiros_destino_de_faltante', sql`(${t.faltante} > 0) = (${t.destinoDelFaltante} is not null)`),
    check(
      'retiros_destino_de_faltante_valido',
      sql`${t.destinoDelFaltante} is null or ${t.destinoDelFaltante} in ('cuenta_por_cobrar_al_custodio', 'perdida')`,
    ),
    check(
      'retiros_tercero_del_custodio',
      sql`${t.custodioTerceroId} is null or ${t.destinoDelFaltante} = 'cuenta_por_cobrar_al_custodio'`,
    ),
  ];
}
