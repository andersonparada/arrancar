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
const diaTexto = (columna: string): string => `(${columna} at time zone ${ZONA})::date`;

/** La zona con la que se lee el día de una marca de tiempo en los saldos. */
export const diaDeGuatemala = diaTexto;
/** Una fecha `AAAA-MM-DD`, una expresión SQL de fecha o `null` (sin corte: lo de hoy). */
export type CorteSql = string | SQL | null;

/** Cómo se lee la vigencia de una aplicación: su alias, su fecha de inicio y, si lo hay, el día en que vale su baja. */
interface OrigenDeVigencia {
  alias: string;
  fecha: string;
  /** Expresión SQL de la fecha de baja; sin ella, el día de la última actualización. */
  baja?: string;
}

/**
 * Una aplicación (de cobro, de abono o de retención) cuenta si está vigente o, con corte, si se desactivó después de él.
 * La baja vale desde la fecha del hecho (rechazo o anulación del cobro) y, si no la hay, desde la última actualización.
 */
export function vigenteAlCorte(origen: OrigenDeVigencia, corte: CorteSql): SQL {
  const { alias, fecha } = origen;
  if (corte === null) return sql.raw(`${alias}.vigente`);
  const ultima = diaTexto(`${alias}.actualizado_en`);
  const baja = sql.raw(origen.baja === undefined ? ultima : `least(${origen.baja}, ${ultima})`);
  return sql`${sql.raw(`${fecha} <= `)}${corte}::date and (${sql.raw(`${alias}.vigente or `)}${baja} > ${corte}::date)`;
}

/**
 * Un registro con `estado` (ajuste, castigo, recuperación, devolución) cuenta si está vigente o se anuló después del
 * corte. `diaDeBaja` es la expresión SQL del día desde el que deja de contar; sin ella, el de su anulación.
 */
export function estadoAlCorte(alias: string, corte: CorteSql, diaDeBaja?: string): SQL {
  if (corte === null) return sql.raw(`${alias}.estado = 'vigente'`);
  const baja = sql.raw(diaDeBaja ?? diaTexto(`${alias}.anulado_en`));
  return sql`${sql.raw(`${alias}.fecha <= `)}${corte}::date and (${sql.raw(`${alias}.estado = 'vigente' or `)}${baja} > ${corte}::date)`;
}

/** Los ajustes con su cobro: la unión es externa para no perder los que no nacieron de uno. */
export const AJUSTES_CON_SU_COBRO = `cuentas_por_cobrar.ajustes_de_saldo a
  left join cuentas_por_cobrar.cobros c on c.id = a.cobro_id`;

/**
 * El día desde el que deja de contar un ajuste anulado, para saldos y estado de cuenta: si nació de un cobro, desde que
 * ese cobro se rechazó o se anuló, aunque se haya registrado después (`anulado_en` dice solo cuándo se registró); si no,
 * el de su anulación. `cobro` es la unión externa por el `cobro_id` del ajuste.
 */
export const diaDeBajaDelAjuste = (ajuste: string, cobro: string): string =>
  `least(${cobro}.fecha_de_rechazo, ${cobro}.fecha_de_anulacion, ${diaTexto(`${ajuste}.anulado_en`)})`;

export const ajusteAlCorte = (corte: CorteSql): SQL => estadoAlCorte('a', corte, diaDeBajaDelAjuste('a', 'c'));

/** La suma de los montos de una tabla ligada al documento por `llave`. */
function sumaDe(origen: { desde: string; llave: string; cuenta: SQL }): SQL {
  return sql`coalesce((select sum(a.monto) from ${sql.raw(origen.desde)} where ${sql.raw(origen.llave)} = ${documentos.id} and ${origen.cuenta}), 0)`;
}

const DE = (tabla: string) => `cuentas_por_cobrar.${tabla} a`;

/** Lo que baja o sube el saldo de un cargo (sin su base). */
function movimientosDeUnCargo(corte: string | null): SQL {
  const cobros = sumaDe({
    desde: `${DE('aplicaciones_de_cobros')} join cuentas_por_cobrar.cobros c on c.id = a.cobro_id`,
    llave: 'a.cargo_id',
    cuenta: vigenteAlCorte({ alias: 'a', fecha: 'a.fecha', baja: 'c.fecha_de_rechazo, c.fecha_de_anulacion' }, corte),
  });
  const notas = sumaDe({
    desde: DE('aplicaciones_de_abonos'),
    llave: 'a.cargo_id',
    cuenta: vigenteAlCorte({ alias: 'a', fecha: 'a.fecha' }, corte),
  });
  const retenciones = sumaDe({
    desde: `${DE('retenciones_aplicadas')} join cuentas_por_cobrar.cobros c on c.id = a.cobro_id`,
    llave: 'a.cargo_id',
    cuenta: vigenteAlCorte({ alias: 'a', fecha: 'c.fecha', baja: 'c.fecha_de_anulacion' }, corte),
  });
  const ajustes = sumaDe({ desde: AJUSTES_CON_SU_COBRO, llave: 'a.documento_id', cuenta: ajusteAlCorte(corte) });
  const castigos = sumaDe({ desde: DE('castigos'), llave: 'a.cargo_id', cuenta: estadoAlCorte('a', corte) });
  const recuperaciones = sumaDe({
    desde: `${DE('recuperaciones')} join cuentas_por_cobrar.castigos k on k.id = a.castigo_id`,
    llave: 'k.cargo_id',
    cuenta: estadoAlCorte('a', corte),
  });
  return sql`(${cobros} + ${notas} + ${retenciones} + ${ajustes} + ${castigos} - ${recuperaciones})`;
}

/** La aplicación que se trasladó a la factura ya cuenta allí: en el abono no se suma dos veces (§6.4). */
const SIN_TRASLADAR = sql.raw(
  'not exists (select 1 from cuentas_por_cobrar.aplicaciones_de_abonos n where n.trasladada_de_id = a.id)',
);

/** Lo que consume el saldo libre de un abono: lo aplicado a cargos y lo devuelto al cliente. */
function usosDeUnAbono(corte: string | null): SQL {
  const aplicado = sumaDe({
    desde: DE('aplicaciones_de_abonos'),
    llave: 'a.abono_id',
    cuenta: sql`${vigenteAlCorte({ alias: 'a', fecha: 'a.fecha' }, corte)} and ${SIN_TRASLADAR}`,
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

/**
 * Desde qué día existe el documento en la cartera (`diaDeEntrada`): su emisión, salvo el que vino de «Clientes sin
 * auxiliar», que hasta el día en que se ingresó contaba allá (si no, un corte anterior lo sumaría dos veces).
 */
const desdeCuando = sql`coalesce(${documentos.ingresadoEl}, ${documentos.fechaEmision})`;

/** Los documentos que existen y cuentan al corte: emitidos hasta él y no anulados ni sustituidos todavía. */
export function documentoCuentaAlCorte(corte: string | SQL | null): SQL {
  if (corte === null) return sql`${documentos.estado} = 'vigente'`;
  return sql`${desdeCuando} <= ${corte}::date and (${documentos.estado} = 'vigente'
    or (${documentos.estado} = 'anulado' and (${documentos.anuladoEn} at time zone ${sql.raw(ZONA)})::date > ${corte}::date)
    or (${documentos.estado} = 'sustituido' and ${documentos.sustituidoEl} > ${corte}::date))`;
}
