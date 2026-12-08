import { and, asc, gte, isNull, lte, sql } from 'drizzle-orm';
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

/** Vigentes, entre monedas distintas y dentro del rango. */
const conversionesVigentes = ({ desde, hasta }: RangoDeLaPregunta) =>
  and(
    isNull(transferencias.anuladaEn),
    sql`${transferencias.monedaOrigen} <> ${transferencias.monedaDestino}`,
    gte(transferencias.fecha, desde),
    lte(transferencias.fecha, hasta),
  );

/** Las transferencias vigentes del rango entre monedas distintas, con el diferencial que guardaron. */
export async function conversionesDelRango(rango: RangoDeLaPregunta): Promise<ConversionDelRango[]> {
  const filas = await transaccionEnCurso()
    .select(COLUMNAS)
    .from(transferencias)
    .where(conversionesVigentes(rango))
    .orderBy(asc(transferencias.fecha), asc(transferencias.id));
  return filas.map(({ monto, diferencial, valorDeSalida: salida, ...resto }) => ({
    ...resto,
    montoOrigenCentavos: aCentavos(monto),
    valorDeSalidaEnQuetzalesCentavos: aCentavos(salida),
    diferencialEnQuetzalesCentavos: aCentavos(diferencial),
  }));
}
