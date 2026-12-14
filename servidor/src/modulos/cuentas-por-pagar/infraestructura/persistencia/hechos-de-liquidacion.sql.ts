import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RangoDeLaPregunta } from '../../aplicacion/puertos/puertos-de-partidas-en-moneda.js';
import type { HechoDeLiquidacion } from '../../dominio/liquidaciones-del-mes.js';
import { diaAnteriorDe } from '../../dominio/partida-en-moneda.js';
import { FIN_DE_MES_COBRADO, diaEnGuatemala, pagoCuentaAlCorte } from './saldos-al-corte.sql.js';

/**
 * Las filas que rebajan el saldo de los documentos en moneda extranjera, vistas el día anterior al rango (`inicio`) y al
 * último día (`final`). Cada fuente copia la regla de «cuenta al corte» de `saldos-al-corte.sql.ts` (pagos, notas,
 * ajustes y reintegros), así lo que se informa cuadra con el saldo que informa el mismo módulo.
 */
interface Cortes {
  empresaId: string;
  inicio: string;
  final: string;
}

type Fila = Record<string, string | null>;

/** El pago cuenta al corte: vigente (o anulado después), con efecto hasta el corte y ya registrado. */
const cuentaElPago = (corte: string): SQL =>
  sql`(${pagoCuentaAlCorte(corte)} and e.efecto <= ${corte}::date
       and (p.fecha <= ${corte}::date or ${diaEnGuatemala('p.creado_en')} <= ${corte}::date))`;

const cuentaElAjuste = (corte: string): SQL =>
  sql`(a.fecha <= ${corte}::date and (a.estado = 'vigente' or ${diaEnGuatemala('a.anulado_en')} > ${corte}::date))`;

const cuentaElReintegro = (corte: string): SQL =>
  sql`(r.fecha <= ${corte}::date and (r.estado = 'vigente' or r.fecha_de_anulacion > ${corte}::date))`;

const aHecho = (fila: Fila): HechoDeLiquidacion => ({
  documentoId: String(fila.documento_id),
  clase: String(fila.clase) as HechoDeLiquidacion['clase'],
  montoCentavos: aCentavos(String(fila.monto)),
  enQuetzalesCentavos: aCentavos(String(fila.en_quetzales)),
  cuentaAlInicio: fila.cuenta_al_inicio === 'true',
  cuentaAlFinal: fila.cuenta_al_final === 'true',
  desde: String(fila.desde),
  hasta: fila.hasta ?? null,
});

async function leer(consulta: SQL): Promise<HechoDeLiquidacion[]> {
  const { rows } = await transaccionEnCurso().execute(consulta);
  return (rows as Fila[]).map(aHecho);
}

/** Lo que cada pago entrega a cada cargo; el de la cuenta de apertura es de clase `apertura` (se liquida al tipo del documento). */
function pagos({ empresaId, inicio, final }: Cortes): Promise<HechoDeLiquidacion[]> {
  return leer(sql`
    select a.cargo_id::text as documento_id,
           case when p.forma = 'cuenta_de_apertura' then 'apertura' else 'pago' end as clase,
           a.monto::text as monto, a.monto_en_quetzales::text as en_quetzales,
           ${cuentaElPago(inicio)}::text as cuenta_al_inicio, ${cuentaElPago(final)}::text as cuenta_al_final,
           greatest(e.efecto, least(p.fecha, ${diaEnGuatemala('p.creado_en')}))::text as desde,
           p.fecha_de_anulacion::text as hasta
      from cuentas_por_pagar.aplicaciones_de_pagos a
      join cuentas_por_pagar.pagos p on p.id = a.pago_id and p.empresa_id = ${empresaId}::uuid
      join cuentas_por_pagar.documentos d on d.id = a.cargo_id and d.empresa_id = ${empresaId}::uuid
      left join bancos.movimientos m on m.id = p.movimiento_id
      left join bancos.conciliaciones cn on cn.id = m.conciliacion_id and cn.estado = 'autorizada'
     cross join lateral (select least(p.fecha, coalesce(${FIN_DE_MES_COBRADO}, p.fecha)) as efecto) e
     where a.empresa_id = ${empresaId}::uuid and d.moneda <> 'GTQ'
       and (${cuentaElPago(inicio)} or ${cuentaElPago(final)})`);
}

/** Cada aplicación de nota rebaja dos documentos: el cargo y la nota. Cuenta desde su fecha; nunca se anula. */
function aplicacionesDeNotas({ empresaId, inicio, final }: Cortes): Promise<HechoDeLiquidacion[]> {
  return leer(sql`
    select x.documento_id::text as documento_id, 'nota' as clase, a.monto::text as monto,
           a.monto_en_quetzales::text as en_quetzales,
           (a.fecha <= ${inicio}::date)::text as cuenta_al_inicio, 'true' as cuenta_al_final,
           a.fecha::text as desde, null::text as hasta
      from cuentas_por_pagar.aplicaciones_de_notas a
     cross join lateral (values (a.cargo_id), (a.nota_id)) x(documento_id)
      join cuentas_por_pagar.documentos d on d.id = x.documento_id and d.empresa_id = ${empresaId}::uuid
     where a.empresa_id = ${empresaId}::uuid and d.moneda <> 'GTQ' and a.fecha <= ${final}::date`);
}

/** Los ajustes de saldo (diferencias menores y ajustes de notas): cuentan mientras estén vigentes. */
function ajustes({ empresaId, inicio, final }: Cortes): Promise<HechoDeLiquidacion[]> {
  return leer(sql`
    select a.documento_id::text as documento_id, 'ajuste' as clase, a.monto::text as monto,
           a.monto_en_quetzales::text as en_quetzales,
           ${cuentaElAjuste(inicio)}::text as cuenta_al_inicio, ${cuentaElAjuste(final)}::text as cuenta_al_final,
           a.fecha::text as desde, ${diaEnGuatemala('a.anulado_en')}::text as hasta
      from cuentas_por_pagar.ajustes_de_saldo a
      join cuentas_por_pagar.documentos d on d.id = a.documento_id and d.empresa_id = ${empresaId}::uuid
     where a.empresa_id = ${empresaId}::uuid and d.moneda <> 'GTQ'
       and (${cuentaElAjuste(inicio)} or ${cuentaElAjuste(final)})`);
}

/** Lo que los reintegros devolvieron de cada nota; el equivalente se saca con el tipo del reintegro. */
function reintegros({ empresaId, inicio, final }: Cortes): Promise<HechoDeLiquidacion[]> {
  return leer(sql`
    select ar.nota_id::text as documento_id, 'pago' as clase, ar.monto::text as monto,
           round(ar.monto * r.tipo_de_cambio, 2)::text as en_quetzales,
           ${cuentaElReintegro(inicio)}::text as cuenta_al_inicio, ${cuentaElReintegro(final)}::text as cuenta_al_final,
           r.fecha::text as desde, r.fecha_de_anulacion::text as hasta
      from cuentas_por_pagar.aplicaciones_de_reintegros ar
      join cuentas_por_pagar.reintegros r on r.id = ar.reintegro_id and r.empresa_id = ${empresaId}::uuid
      join cuentas_por_pagar.documentos d on d.id = ar.nota_id and d.empresa_id = ${empresaId}::uuid
     where ar.empresa_id = ${empresaId}::uuid and d.moneda <> 'GTQ'
       and (${cuentaElReintegro(inicio)} or ${cuentaElReintegro(final)})`);
}

/** Todos los hechos de liquidación de documentos en moneda extranjera para el rango. */
export async function hechosDeLiquidacionEnMoneda({
  empresaId,
  desde,
  hasta,
}: RangoDeLaPregunta): Promise<HechoDeLiquidacion[]> {
  const cortes = { empresaId, inicio: diaAnteriorDe(desde), final: hasta };
  return [
    ...(await pagos(cortes)),
    ...(await aplicacionesDeNotas(cortes)),
    ...(await ajustes(cortes)),
    ...(await reintegros(cortes)),
  ];
}
