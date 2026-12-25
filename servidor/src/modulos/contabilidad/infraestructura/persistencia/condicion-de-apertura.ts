import { sql, type SQL } from 'drizzle-orm';
import { ROL_DE_LA_PUENTE } from '../../dominio/apertura.js';
import { RECURSO_DE_AJUSTES } from '../../dominio/hechos/reglas/dinero-guardado.js';
import { inicios } from './inicios.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

/**
 * El efectivo contado al iniciar: el ajuste `saldo_inicial` de Ventas y cobros, que nace automático, con la fecha de
 * inicio de la contabilidad y contra la puente de apertura.
 */
export const esEfectivoContadoAlIniciar = (): SQL => sql`(
  ${partidas.tipo} = 'automatica' and ${partidas.origenModulo} = ${RECURSO_DE_AJUSTES}
  and exists (select 1 from ${inicios} i where i.fecha = ${partidas.fecha})
  and exists (select 1 from ${lineasDePartida} l where l.partida_id = ${partidas.id} and l.rol = ${ROL_DE_LA_PUENTE})
)`;

/**
 * Lo que los estados leen como saldo con que se empezó y no como movimiento: las partidas de apertura y el efectivo
 * contado al iniciar. Otras partidas con la puente, como las de un pago, no cuentan.
 */
export const esDeApertura = (): SQL => sql`(${partidas.tipo} = 'apertura' or ${esEfectivoContadoAlIniciar()})`;
