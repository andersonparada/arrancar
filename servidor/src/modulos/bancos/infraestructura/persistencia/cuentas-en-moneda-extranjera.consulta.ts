import { and, asc, eq, isNull, ne, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  HechosDeCuentaExtranjera,
  RangoDeLaPregunta,
} from '../../aplicacion/puertos/consultas-de-moneda-extranjera.js';
import { efectoEnLibros } from './condiciones-en-transito.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** Lo que el movimiento hace al saldo en quetzales: el crédito suma; el débito y el cheque restan. */
const efectoEnQuetzales = sql`case when ${movimientos.tipo} = 'credito' then ${movimientos.montoEnQuetzales} else -${movimientos.montoEnQuetzales} end`;

/**
 * La fecha que cuenta para el fondo: la de las partidas de apertura (cheques en circulación, depósitos en tránsito) es la
 * del corte de su cuenta (la del saldo del banco), no la del cheque; quedaron en libros al tipo del corte (V-7).
 */
const fechaEnElFondo = sql`(case when ${movimientos.saldoInicial} then greatest(${movimientos.fecha}, (
  select max(corte.fecha) from ${movimientos} corte
  where corte.cuenta_bancaria_id = ${movimientos.cuentaBancariaId}
    and corte.parte_de_apertura = 'saldo_del_banco' and corte.anulado_en is null
)) else ${movimientos.fecha} end)`;

const sumaCuando = (efecto: ReturnType<typeof sql>, condicion: ReturnType<typeof sql>) =>
  sql<string>`(coalesce(sum(${efecto}) filter (where ${condicion}), 0))::numeric(14,2)::text`;

function columnasDelRango({ desde, hasta }: RangoDeLaPregunta) {
  const alHasta = sql`${fechaEnElFondo} <= ${hasta}::date`;
  const enElRango = sql`${fechaEnElFondo} >= ${desde}::date and ${alHasta}`;
  return {
    primero: sql<string | null>`(min(${fechaEnElFondo}) filter (where ${alHasta}))::text`,
    inicio: sumaCuando(efectoEnLibros, sql`${fechaEnElFondo} < ${desde}::date`),
    final: sumaCuando(efectoEnLibros, alHasta),
    enQuetzalesDelRango: sumaCuando(efectoEnQuetzales, enElRango),
    enQuetzalesAlFinal: sumaCuando(efectoEnQuetzales, alHasta),
    delRango: sql<number>`(count(${movimientos.id}) filter (where ${enElRango}))::int`,
  };
}

/** Una fila por cuenta distinta de GTQ: saldos en libros, equivalentes en quetzales y movimientos del rango. */
export async function cuentasEnMonedaExtranjera(rango: RangoDeLaPregunta): Promise<HechosDeCuentaExtranjera[]> {
  const filas = await transaccionEnCurso()
    .select({
      cuentaBancariaId: cuentasBancarias.id,
      nombre: cuentasBancarias.nombre,
      moneda: cuentasBancarias.moneda,
      ...columnasDelRango(rango),
    })
    .from(cuentasBancarias)
    .innerJoin(movimientos, and(eq(movimientos.cuentaBancariaId, cuentasBancarias.id), isNull(movimientos.anuladoEn)))
    .where(ne(cuentasBancarias.moneda, 'GTQ'))
    .groupBy(cuentasBancarias.id, cuentasBancarias.nombre, cuentasBancarias.moneda)
    .orderBy(asc(cuentasBancarias.nombre), asc(cuentasBancarias.id));
  return filas.map((fila) => ({
    cuentaBancariaId: fila.cuentaBancariaId,
    nombre: fila.nombre,
    moneda: fila.moneda,
    fechaDelPrimerMovimiento: fila.primero,
    saldoAlInicioCentavos: aCentavos(fila.inicio),
    saldoAlFinalCentavos: aCentavos(fila.final),
    movimientosEnQuetzalesCentavos: aCentavos(fila.enQuetzalesDelRango),
    valorEnQuetzalesCentavos: aCentavos(fila.enQuetzalesAlFinal),
    movimientosDelRango: fila.delRango,
  }));
}
