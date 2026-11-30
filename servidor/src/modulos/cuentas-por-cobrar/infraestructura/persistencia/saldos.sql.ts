import { sql, type SQL } from 'drizzle-orm';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';

/**
 * Las piezas de SQL del saldo derivado de un documento (§3.6 de cartera), con o sin fecha de corte. Sin corte cuenta lo
 * vigente hoy. Con corte cuenta cada movimiento desde su fecha y hasta el día en que se anuló: una aplicación o una
 * retención desactivada se toma por el día de su última actualización (no guardan la fecha de baja), y lo demás, por su
 * `anulado_en`. Todo se expresa sobre `cuentas_por_cobrar.documentos` sin alias, para usarlo en listas y fichas.
 */

const ZONA = "'America/Guatemala'";

/** El día de Guatemala de una marca de tiempo. */
const dia = (columna: string): SQL => sql.raw(`(${columna} at time zone ${ZONA})::date`);

/** Una aplicación (de cobro, de abono o de retención) cuenta si está vigente o, con corte, si se desactivó después de él. */
function vigenteAlCorte(alias: string, fecha: string, corte: string | null): SQL {
  if (corte === null) return sql.raw(`${alias}.vigente`);
  return sql`${sql.raw(`${fecha} <= `)}${corte}::date and (${sql.raw(`${alias}.vigente or `)}${dia(`${alias}.actualizado_en`)} > ${corte}::date)`;
}

/** Un registro con `estado` (ajuste, castigo, recuperación, devolución) cuenta si está vigente o se anuló después del corte. */
function estadoAlCorte(alias: string, corte: string | null): SQL {
  if (corte === null) return sql.raw(`${alias}.estado = 'vigente'`);
  return sql`${sql.raw(`${alias}.fecha <= `)}${corte}::date and (${sql.raw(`${alias}.estado = 'vigente' or `)}${dia(`${alias}.anulado_en`)} > ${corte}::date)`;
}

/** La suma de los montos de una tabla ligada al documento por `llave`. */
function sumaDe(origen: { desde: string; llave: string; cuenta: SQL }): SQL {
  return sql`coalesce((select sum(a.monto) from ${sql.raw(origen.desde)} where ${sql.raw(origen.llave)} = ${documentos.id} and ${origen.cuenta}), 0)`;
}

const DE = (tabla: string) => `cuentas_por_cobrar.${tabla} a`;

/** Lo que baja o sube el saldo de un cargo (sin su base). */
function movimientosDeUnCargo(corte: string | null): SQL {
  const cobros = sumaDe({
    desde: DE('aplicaciones_de_cobros'),
    llave: 'a.cargo_id',
    cuenta: vigenteAlCorte('a', 'a.fecha', corte),
  });
  const notas = sumaDe({
    desde: DE('aplicaciones_de_abonos'),
    llave: 'a.cargo_id',
    cuenta: vigenteAlCorte('a', 'a.fecha', corte),
  });
  const retenciones = sumaDe({
    desde: `${DE('retenciones_aplicadas')} join cuentas_por_cobrar.cobros c on c.id = a.cobro_id`,
    llave: 'a.cargo_id',
    cuenta: vigenteAlCorte('a', 'c.fecha', corte),
  });
  const ajustes = sumaDe({ desde: DE('ajustes_de_saldo'), llave: 'a.documento_id', cuenta: estadoAlCorte('a', corte) });
  const castigos = sumaDe({ desde: DE('castigos'), llave: 'a.cargo_id', cuenta: estadoAlCorte('a', corte) });
  const recuperaciones = sumaDe({
    desde: `${DE('recuperaciones')} join cuentas_por_cobrar.castigos k on k.id = a.castigo_id`,
    llave: 'k.cargo_id',
    cuenta: estadoAlCorte('a', corte),
  });
  return sql`(${cobros} + ${notas} + ${retenciones} + ${ajustes} + ${castigos} - ${recuperaciones})`;
}

/** Lo que consume el saldo libre de un abono: lo aplicado a cargos y lo devuelto al cliente. */
function usosDeUnAbono(corte: string | null): SQL {
  const aplicado = sumaDe({
    desde: DE('aplicaciones_de_abonos'),
    llave: 'a.abono_id',
    cuenta: vigenteAlCorte('a', 'a.fecha', corte),
  });
  const devuelto = sumaDe({
    desde: `${DE('devoluciones_de_saldo')} join cuentas_por_cobrar.devoluciones d on d.id = a.devolucion_id`,
    llave: 'a.abono_id',
    cuenta: estadoAlCorte('d', corte),
  });
  return sql`(${aplicado} + ${devuelto})`;
}

const base = sql`coalesce(${documentos.saldoAlInicio}, ${documentos.total})`;

/** Lo que se aplicó o rebajó del documento: de un cargo, lo cobrado y rebajado; de un abono, lo que ya salió de él. */
export function aplicadoSql(corte: string | null = null): SQL {
  return sql`case ${documentos.clase} when 'cargo' then ${movimientosDeUnCargo(corte)} else ${usosDeUnAbono(corte)} end`;
}

/** El saldo del documento: de un cargo, lo que falta cobrar; de un abono, lo que le queda libre. */
export function saldoSql(corte: string | null = null): SQL {
  return sql`${base} - (${aplicadoSql(corte)})`;
}

/** Los documentos que existen y cuentan al corte: emitidos hasta él y no anulados ni sustituidos todavía. */
export function documentoCuentaAlCorte(corte: string | null): SQL {
  if (corte === null) return sql`${documentos.estado} = 'vigente'`;
  return sql`${documentos.fechaEmision} <= ${corte}::date and (${documentos.estado} = 'vigente'
    or (${documentos.estado} = 'anulado' and (${documentos.anuladoEn} at time zone ${sql.raw(ZONA)})::date > ${corte}::date)
    or (${documentos.estado} = 'sustituido' and ${documentos.sustituidoEl} > ${corte}::date))`;
}
