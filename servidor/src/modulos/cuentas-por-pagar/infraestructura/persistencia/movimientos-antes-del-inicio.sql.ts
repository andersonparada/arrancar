import { sql, type SQL } from 'drizzle-orm';
import {
  FIN_DE_MES_COBRADO,
  cuentaElAjuste,
  cuentaElPago,
  cuentaElReintegro,
  pagoCuentaAlCorte,
} from './saldos-al-corte.sql.js';

/**
 * La fecha del primer movimiento de un saldo inicial (cargo o nota), solo si al corte que quedaría con la nueva fecha de
 * inicio (el día anterior) alguno ya cambió lo que se cargó; sin filas si no. Cuenta con las reglas de los reportes a una
 * fecha: lo anulado después del corte valía a esa fecha. La fecha es la del primer movimiento que rigió algún día, así
 * que elegirla o una anterior siempre se puede. Todo bajo la seguridad por empresa.
 */
export function primerMovimientoAntesDe(fechaDeInicio: string): SQL {
  const corte = sql`(${fechaDeInicio}::date - 1)`;
  return sql`select (min(fecha) filter (where al_corte or rigio))::text as fecha from (
    ${pagos(corte)}
    union all
    ${notasAplicadas(corte)}
    union all
    ${ajustes(corte)}
    union all
    ${reintegros(corte)}
  ) m having bool_or(al_corte)`;
}

const INICIALES = sql.raw(`(select id from cuentas_por_pagar.documentos where origen = 'saldo_inicial')`);

/** Pagos en cualquier forma, desde su fecha de efecto (un cheque cobrado antes rebaja desde fin de ese mes). */
function pagos(corte: SQL): SQL {
  return sql`select e.efecto as fecha, ${cuentaElPago(corte)} as al_corte,
        ${pagoCuentaAlCorte(sql`e.efecto`)} as rigio
      from cuentas_por_pagar.aplicaciones_de_pagos a
      join cuentas_por_pagar.pagos p on p.id = a.pago_id
      left join bancos.movimientos m on m.id = p.movimiento_id
      left join bancos.conciliaciones cn on cn.id = m.conciliacion_id and cn.estado = 'autorizada'
     cross join lateral (select least(p.fecha, coalesce(${FIN_DE_MES_COBRADO}, p.fecha)) as efecto) e
     where a.cargo_id in ${INICIALES}`;
}

/** Notas aplicadas, sea inicial el cargo o la nota; no se anulan (quitarlas las borra). */
function notasAplicadas(corte: SQL): SQL {
  return sql`select a.fecha, a.fecha <= ${corte} as al_corte, true as rigio
      from cuentas_por_pagar.aplicaciones_de_notas a
     where a.cargo_id in ${INICIALES} or a.nota_id in ${INICIALES}`;
}

/** Ajustes del saldo libre de una nota inicial y diferencias saldadas de un cargo inicial. */
function ajustes(corte: SQL): SQL {
  return sql`select a.fecha, ${cuentaElAjuste(corte)} as al_corte, ${cuentaElAjuste(sql`a.fecha`)} as rigio
      from cuentas_por_pagar.ajustes_de_saldo a
     where a.documento_id in ${INICIALES}`;
}

/** Lo que un proveedor devolvió contra una nota inicial. */
function reintegros(corte: SQL): SQL {
  return sql`select r.fecha, ${cuentaElReintegro(corte)} as al_corte, ${cuentaElReintegro(sql`r.fecha`)} as rigio
      from cuentas_por_pagar.aplicaciones_de_reintegros ar
      join cuentas_por_pagar.reintegros r on r.id = ar.reintegro_id
     where ar.nota_id in ${INICIALES}`;
}
