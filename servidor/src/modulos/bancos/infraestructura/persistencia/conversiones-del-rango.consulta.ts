import { and, gte, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConversionDelRango, RangoDeLaPregunta } from '../../aplicacion/puertos/consultas-de-moneda-extranjera.js';
import { transferencias } from './transferencias.tablas.js';

/**
 * El equivalente en quetzales de la pata de salida de la transferencia (sin contar inversos). Las columnas van con su
 * nombre completo: dentro de una subconsulta Drizzle las escribiría sin tabla y chocarían con las de afuera.
 */
const valorDeSalida = sql<string>`(select coalesce(sum(m.monto_en_quetzales), 0)
  from bancos.movimientos m
  where m.transferencia_id = bancos.transferencias.id
    and m.cuenta_bancaria_id = bancos.transferencias.cuenta_origen_id
    and m.revierte_a_id is null)::numeric(14,2)::text`;

const COLUMNAS = {
  transferenciaId: transferencias.id,
  fecha: transferencias.fecha,
  numero: transferencias.numero,
  monedaOrigen: transferencias.monedaOrigen,
  monedaDestino: transferencias.monedaDestino,
  monto: transferencias.monto,
  diferencial: transferencias.diferencialEnQuetzales,
  valorDeSalida,
};

/** La fecha de los inversos de una transferencia anulada (los dos llevan la misma). */
const fechaDeLosInversos = sql<string | null>`(select max(m.fecha)
  from bancos.movimientos m
  where m.transferencia_id = bancos.transferencias.id
    and m.revierte_a_id is not null)::text`;

const entreMonedasDistintas = sql`${transferencias.monedaOrigen} <> ${transferencias.monedaDestino}`;

const enElRango = (fecha: string, { desde, hasta }: RangoDeLaPregunta): boolean => fecha >= desde && fecha <= hasta;

/** Vigentes, entre monedas distintas y dentro del rango. */
const conversionesVigentes = ({ desde, hasta }: RangoDeLaPregunta) =>
  and(
    isNull(transferencias.anuladaEn),
    entreMonedasDistintas,
    gte(transferencias.fecha, desde),
    lte(transferencias.fecha, hasta),
  );

function aConversion(resto: FilaDeConversion): ConversionDelRango {
  return {
    transferenciaId: resto.transferenciaId,
    fecha: resto.fecha,
    numero: resto.numero,
    monedaOrigen: resto.monedaOrigen,
    monedaDestino: resto.monedaDestino,
    montoOrigenCentavos: aCentavos(resto.monto),
    valorDeSalidaEnQuetzalesCentavos: aCentavos(resto.valorDeSalida),
    diferencialEnQuetzalesCentavos: aCentavos(resto.diferencial),
  };
}

interface FilaDeConversion {
  transferenciaId: string;
  fecha: string;
  numero: number | null;
  monedaOrigen: string;
  monedaDestino: string;
  monto: string;
  diferencial: string;
  valorDeSalida: string;
}

/**
 * Una transferencia anulada pesa en el mes de su fecha y, si los inversos caen en otro mes, el realizado contrario
 * pesa en el mes de los inversos (cada mes queda cuadrado por sí solo; el cierre de un mes ya informado no cambia).
 * Si los inversos caen en el mismo mes, el efecto es cero y no se informa.
 */
function conversionesDeAnulada(fila: FilaDeConversion & { fechaDeInversos: string | null }, rango: RangoDeLaPregunta) {
  const { fechaDeInversos, ...resto } = fila;
  if (fechaDeInversos === null || fechaDeInversos.slice(0, 7) === resto.fecha.slice(0, 7)) return [];
  const original = aConversion(resto);
  const contraria = {
    ...original,
    fecha: fechaDeInversos,
    diferencialEnQuetzalesCentavos: -original.diferencialEnQuetzalesCentavos,
  };
  return [original, contraria].filter(({ fecha }) => enElRango(fecha, rango));
}

/** Las anuladas cuya fecha o la de sus inversos puede caer en el rango (se afina en memoria por mes). */
const anuladasRelacionadas = ({ desde, hasta }: RangoDeLaPregunta) =>
  and(
    isNotNull(transferencias.anuladaEn),
    entreMonedasDistintas,
    sql`(${transferencias.fecha} <= ${hasta} or ${fechaDeLosInversos}::date >= ${desde})`,
    sql`(${transferencias.fecha} >= ${desde} or ${fechaDeLosInversos}::date <= ${hasta})`,
  );

/**
 * Las conversiones entre monedas distintas del rango, con el diferencial que guardó la transferencia: las vigentes
 * y, de las anuladas, lo que quedó en cada mes.
 */
export async function conversionesDelRango(rango: RangoDeLaPregunta): Promise<ConversionDelRango[]> {
  const bd = transaccionEnCurso();
  const vigentes = await bd.select(COLUMNAS).from(transferencias).where(conversionesVigentes(rango));
  const anuladas = await bd
    .select({ ...COLUMNAS, fechaDeInversos: fechaDeLosInversos })
    .from(transferencias)
    .where(anuladasRelacionadas(rango));
  return [...vigentes.map(aConversion), ...anuladas.flatMap((fila) => conversionesDeAnulada(fila, rango))].sort(
    (a, b) => a.fecha.localeCompare(b.fecha) || a.transferenciaId.localeCompare(b.transferenciaId),
  );
}
