import { sql, type SQL } from 'drizzle-orm';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import {
  AJUSTES_CON_SU_COBRO,
  ajusteAlCorte,
  estadoAlCorte,
  fueraDeUnTramoSustituido,
  saldoSql,
  vigenteAlCorte,
} from './saldos.sql.js';
import { cobroContabaAl } from './vigencia-al-corte.sql.js';

/**
 * La fecha de lo primero que, al corte que quedaría con la nueva fecha de inicio (el día anterior), impide el cambio:
 * un movimiento sobre lo cargado como saldo inicial, dinero a favor recibido en Arrancar o una venta que se debía.
 * `es_venta` dice si entre lo que lo impide hay una venta. `fecha` es nula si no hay nada. Los movimientos cuentan lo que
 * contaba a ese corte: anular después no cambia los saldos de antes. Todo bajo la seguridad por empresa.
 */
export function primerMovimientoAntesDe(fechaDeInicio: string): SQL {
  const corte = sql`(${fechaDeInicio}::date - 1)`;
  return sql`select min(fecha)::text as fecha, coalesce(bool_or(es_venta), false) as es_venta from (
    select fecha, false as es_venta from (
      ${aplicacionesSobreIniciales(corte)}
      union all
      ${bajasSobreIniciales(corte)}
      union all
      ${dineroAFavor(corte)}
    ) cargado
    union all
    ${ventasConSaldo(corte)}
  ) m`;
}

/**
 * Las ventas (todo cargo que no es saldo inicial) emitidas hasta el corte que ese día se debían. Lo pagado después no las
 * salva, y una venta anulada ya no impide el cambio (punto 28). No depende de que Libro de ventas esté activo.
 */
function ventasConSaldo(corte: SQL): SQL {
  return sql`select ${documentos.fechaEmision} as fecha,
      ${documentos.origen} <> 'cheque_rechazado' as es_venta from ${documentos}
    where ${documentos.clase} = 'cargo' and ${documentos.origen} <> 'saldo_inicial'
      and ${documentos.fechaEmision} <= ${corte}
      and (${documentos.estado} = 'vigente'
        or (${documentos.estado} = 'sustituido' and ${documentos.sustituidoEl} > ${corte}))
      and ${fueraDeUnTramoSustituido(corte)} and ${saldoSql(corte)} > 0`;
}

const INICIALES = sql.raw(`(select id from cuentas_por_cobrar.documentos where origen = 'saldo_inicial'
  and estado = 'vigente')`);
const A_FAVOR = sql.raw(
  `(select id from cuentas_por_cobrar.cobros where forma = 'saldo_inicial' and estado = 'vigente')`,
);

/** Aplicaciones de cobros y de abonos, y retenciones, sobre lo cargado (o con su dinero). */
function aplicacionesSobreIniciales(corte: SQL): SQL {
  const aplicacion = vigenteAlCorte(
    { alias: 'a', fecha: 'a.fecha', baja: 'c.fecha_de_rechazo, c.fecha_de_anulacion' },
    corte,
  );
  const abono = vigenteAlCorte({ alias: 'a', fecha: 'a.fecha' }, corte);
  const retencion = vigenteAlCorte({ alias: 'a', fecha: 'c.fecha', baja: 'c.fecha_de_anulacion' }, corte);
  return sql`select a.fecha from cuentas_por_cobrar.aplicaciones_de_cobros a
      join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
      where (a.cargo_id in ${INICIALES} or a.cobro_id in ${A_FAVOR}) and ${aplicacion}
    union all
    select a.fecha from cuentas_por_cobrar.aplicaciones_de_abonos a
      where (a.cargo_id in ${INICIALES} or a.abono_id in ${INICIALES}) and ${abono}
    union all
    select c.fecha from cuentas_por_cobrar.retenciones_aplicadas a
      join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
      where a.cargo_id in ${INICIALES} and ${retencion}`;
}

/** Diferencias menores, castigos y devoluciones sobre lo cargado. */
function bajasSobreIniciales(corte: SQL): SQL {
  return sql`select a.fecha from ${sql.raw(AJUSTES_CON_SU_COBRO)}
      where a.documento_id in ${INICIALES} and ${ajusteAlCorte(corte)}
    union all
    select a.fecha from cuentas_por_cobrar.castigos a
      where a.cargo_id in ${INICIALES} and ${estadoAlCorte('a', corte)}
    union all
    select d.fecha from cuentas_por_cobrar.devoluciones_de_saldo v
      join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
      where (v.abono_id in ${INICIALES} or v.cobro_id in ${A_FAVOR}) and ${estadoAlCorte('d', corte)}`;
}

/** Recibos con dinero (no los de la carga ni los de solo retenciones) que al corte seguían con algo sin usar. */
function dineroAFavor(corte: SQL): SQL {
  const aplicado = vigenteAlCorte(
    { alias: 'a', fecha: 'a.fecha', baja: 'cobros.fecha_de_rechazo, cobros.fecha_de_anulacion' },
    corte,
  );
  return sql`select cobros.fecha from cuentas_por_cobrar.cobros
    where cobros.forma not in ('saldo_inicial', 'cuenta_de_apertura', 'solo_retenciones') and ${cobroContabaAl(corte)}
      and cobros.monto
        > coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
                    where a.cobro_id = cobros.id and ${aplicado}), 0)
        + coalesce((select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
                    join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
                    where v.cobro_id = cobros.id and ${estadoAlCorte('d', corte)}), 0)`;
}
