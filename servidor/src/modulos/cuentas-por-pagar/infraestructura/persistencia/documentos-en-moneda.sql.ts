import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RangoDeLaPregunta } from '../../aplicacion/puertos/puertos-de-partidas-en-moneda.js';
import { diaAnteriorDe, type DocumentoEnMoneda } from '../../dominio/partida-en-moneda.js';
import { diaEnGuatemala, saldosAlCorte } from './saldos-al-corte.sql.js';

type Fila = Record<string, string | null>;

const aDocumento = (fila: Fila): DocumentoEnMoneda => ({
  id: String(fila.id),
  proveedor: String(fila.proveedor),
  tipo: String(fila.tipo),
  serie: fila.serie ?? null,
  numero: String(fila.numero),
  origen: String(fila.origen),
  esNota: fila.es_nota === 'true',
  moneda: String(fila.moneda),
  fechaDeEfecto: String(fila.fecha_de_efecto),
  tipoDeCambio: String(fila.tipo_de_cambio),
  totalEnQuetzalesCentavos: aCentavos(String(fila.total_en_quetzales)),
  retencionesEnQuetzalesCentavos: aCentavos(String(fila.retenciones_en_quetzales)),
  montoOriginalCentavos: aCentavos(String(fila.monto_original)),
  saldoAlFinalCentavos: aCentavos(String(fila.saldo)),
});

/**
 * Los documentos en moneda extranjera que cuentan al último día del rango, con el saldo de ese día. Usa las mismas reglas
 * del saldo al corte de los reportes (`saldos-al-corte.sql.ts`): lo anulado a esa fecha no sale.
 */
export async function documentosEnMonedaAlFinal({
  empresaId,
  hasta,
  fechaDeInicio,
}: RangoDeLaPregunta): Promise<DocumentoEnMoneda[]> {
  const { rows } = await transaccionEnCurso().execute(sql`
    with ${saldosAlCorte({ empresaId, corte: hasta, fechaDeInicio })}
    select s.id::text as id, t.nombre_mostrar as proveedor, s.tipo, s.serie, s.numero, s.origen, s.es_nota::text as es_nota,
           d.moneda, s.fecha_de_efecto::text as fecha_de_efecto, d.tipo_de_cambio::text as tipo_de_cambio,
           d.total_en_quetzales::text as total_en_quetzales, d.retenciones_en_quetzales::text as retenciones_en_quetzales,
           (case when s.es_nota then s.base else s.neto end)::text as monto_original, s.saldo::text as saldo
      from saldos s
      join cuentas_por_pagar.documentos d on d.id = s.id and d.empresa_id = ${empresaId}::uuid
      join terceros.proveedores p on p.id = s.proveedor_id
      join terceros.terceros t on t.id = p.tercero_id
     where d.moneda <> 'GTQ'
     order by s.fecha_de_efecto, s.id`);
  return (rows as Fila[]).map(aDocumento);
}

/**
 * Los documentos en moneda extranjera anulados dentro del rango que existían al inicio (cuentan el día anterior al rango):
 * su saldo pendiente se liquida como `anulacion` (U-3). El saldo al final es cero y `anuladoEl` el día de la anulación.
 */
export async function documentosEnMonedaAnuladosEnElRango({
  empresaId,
  desde,
  hasta,
  fechaDeInicio,
}: RangoDeLaPregunta): Promise<DocumentoEnMoneda[]> {
  const { rows } = await transaccionEnCurso().execute(sql`
    with ${saldosAlCorte({ empresaId, corte: diaAnteriorDe(desde), fechaDeInicio })}
    select s.id::text as id, t.nombre_mostrar as proveedor, s.tipo, s.serie, s.numero, s.origen, s.es_nota::text as es_nota,
           d.moneda, s.fecha_de_efecto::text as fecha_de_efecto, d.tipo_de_cambio::text as tipo_de_cambio,
           d.total_en_quetzales::text as total_en_quetzales, d.retenciones_en_quetzales::text as retenciones_en_quetzales,
           (case when s.es_nota then s.base else s.neto end)::text as monto_original, '0' as saldo,
           ${diaEnGuatemala('d.anulado_en')}::text as anulado_el
      from saldos s
      join cuentas_por_pagar.documentos d on d.id = s.id and d.empresa_id = ${empresaId}::uuid
      join terceros.proveedores p on p.id = s.proveedor_id
      join terceros.terceros t on t.id = p.tercero_id
     where d.moneda <> 'GTQ' and d.estado = 'anulado'
       and ${diaEnGuatemala('d.anulado_en')} between ${desde}::date and ${hasta}::date
     order by s.fecha_de_efecto, s.id`);
  return (rows as Fila[]).map((fila) => ({ ...aDocumento(fila), anuladoEl: String(fila.anulado_el) }));
}

/** El saldo en moneda de cada documento extranjero el día anterior al rango; el que aún no contaba no aparece. */
export async function saldosEnMonedaAlInicio({
  empresaId,
  desde,
  fechaDeInicio,
}: RangoDeLaPregunta): Promise<Map<string, number>> {
  const { rows } = await transaccionEnCurso().execute(sql`
    with ${saldosAlCorte({ empresaId, corte: diaAnteriorDe(desde), fechaDeInicio })}
    select s.id::text as id, s.saldo::text as saldo
      from saldos s
      join cuentas_por_pagar.documentos d on d.id = s.id and d.empresa_id = ${empresaId}::uuid
     where d.moneda <> 'GTQ'`);
  return new Map((rows as Fila[]).map((fila) => [String(fila.id), aCentavos(String(fila.saldo))]));
}
