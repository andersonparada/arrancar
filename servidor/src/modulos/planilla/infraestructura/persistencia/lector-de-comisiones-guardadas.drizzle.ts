import { and, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ComisionesCambiadas,
  ComisionesGuardadas,
  LectorDeComisionesGuardadas,
  PedidoDeComisionesGuardadas,
} from '../../aplicacion/puertos/puertos-de-comisiones.js';
import type { AsuetoEnRecibo } from '../../dominio/asuetos-de-comision-por-recalcular.js';
import { ASUETO_DE_COMISION } from '../../dominio/calculo/comision.js';
import { mesDe, periodoDeLaComision, type ComisionPagada } from '../../dominio/calculo/periodo-ganado.js';
import type { DetalleDeComision } from '../../dominio/comision-de-novedad.js';
import { sumarDias, type Periodo } from '../../dominio/periodos-de-planilla.js';
import { condicionDeLaFila } from './lector-de-acumulados.drizzle.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { paraElMotor } from './novedades-de-calculo.drizzle.js';
import { novedades } from './novedades.tablas.js';
import { recibos } from './recibos.tablas.js';
import { conceptos } from './conceptos.tablas.js';

/** Una ausencia o un goce de varios días puede haber empezado antes del rango. */
const DIAS_DE_UNA_AUSENCIA_LARGA = 60;

interface FilaPagada extends Record<string, unknown> {
  trabajador_id: string;
  es_asueto: boolean;
  fecha: string | null;
  monto: string;
  periodo_desde: string;
  periodo_hasta: string;
  detalle: DetalleDeComision | null;
  sin_asueto: boolean;
}

const listaDeIds = (ids: readonly string[]) =>
  sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );

/**
 * Las comisiones y sus asuetos de los recibos aprobados o pagados de las otras planillas, de cualquier grupo y tipo; la
 * función de la base los da sin limitar por alcance, como lo demás que ya se pagó.
 */
async function pagadas({ planillaId, trabajadorIds, rango }: PedidoDeComisionesGuardadas): Promise<FilaPagada[]> {
  const consulta = sql`select trabajador_id, es_asueto, fecha::text, monto, periodo_desde::text, periodo_hasta::text,
      detalle, sin_asueto
    from planilla.comisiones_y_asuetos_pagados(
      ${planillaId}::uuid, array[${listaDeIds(trabajadorIds)}]::uuid[], ${rango.desde}::date)`;
  return (await transaccionEnCurso().execute<FilaPagada>(consulta)).rows;
}

async function aprobadosDe({ planillaId, trabajadorIds, rango }: PedidoDeComisionesGuardadas) {
  const consulta = sql`select trabajador_id, desde::text, hasta::text from planilla.periodos_ordinarios_aprobados(
    ${planillaId}::uuid, array[${listaDeIds(trabajadorIds)}]::uuid[], ${rango.desde}::date)`;
  return (await transaccionEnCurso().execute<{ trabajador_id: string; desde: string; hasta: string }>(consulta)).rows;
}

/** Los días en que se ganó; la de un finiquito sin detalle (un solo día) cuenta por su mes. */
function comisionPagada({ detalle, periodo_desde, periodo_hasta, monto, sin_asueto }: FilaPagada): ComisionPagada {
  const delRecibo = { desde: periodo_desde, hasta: periodo_hasta };
  const porOmision = periodo_desde === periodo_hasta ? mesDe(periodo_desde) : delRecibo;
  return {
    periodo: periodoDeLaComision(detalle ?? undefined, porOmision),
    monto: aCentavos(monto),
    sinAsueto: sin_asueto,
    diasDeclarados: detalle?.diasTrabajados ?? null,
  };
}

async function novedadesDe(trabajadorIds: string[], { desde, hasta }: Periodo) {
  return transaccionEnCurso()
    .select()
    .from(novedades)
    .where(
      and(
        eq(novedades.estado, 'vigente'),
        inArray(novedades.trabajadorId, trabajadorIds),
        gte(novedades.fecha, sumarDias(desde, -DIAS_DE_UNA_AUSENCIA_LARGA)),
        lte(novedades.fecha, hasta),
      ),
    );
}

async function condicionesDe({ planillaId, trabajadorIds, rango }: PedidoDeComisionesGuardadas) {
  const consulta = sql`select * from planilla.condiciones_de_otras_fechas(
    ${planillaId}::uuid, array[${listaDeIds(trabajadorIds)}]::uuid[], ${rango.desde}::date, ${rango.hasta}::date)`;
  return (await transaccionEnCurso().execute<Record<string, string>>(consulta)).rows;
}

type Acumulado = {
  [campo in keyof Required<ComisionesGuardadas>]: Required<ComisionesGuardadas>[campo] extends readonly (infer T)[]
    ? T[]
    : Map<string, number>;
};

const vacio = (): Acumulado => ({
  novedades: [],
  condiciones: [],
  comisiones: [],
  asuetosPagados: new Map(),
  periodosAprobados: [],
});

function anotarPagada(suyo: Acumulado, fila: FilaPagada): void {
  if (!fila.es_asueto) {
    suyo.comisiones.push(comisionPagada(fila));
    return;
  }
  const fecha = fila.fecha!;
  suyo.asuetosPagados.set(fecha, (suyo.asuetosPagados.get(fecha) ?? 0) + aCentavos(fila.monto));
}

/** Sus novedades y sus condiciones en el rango, y lo que ya se aprobó. */
async function anotarLoVigente(resultado: Map<string, Acumulado>, pedido: PedidoDeComisionesGuardadas): Promise<void> {
  for (const fila of await novedadesDe(pedido.trabajadorIds, pedido.rango)) {
    resultado.get(fila.trabajadorId)?.novedades.push(paraElMotor(fila, new Map()));
  }
  for (const fila of await condicionesDe(pedido)) {
    resultado.get(fila.trabajador_id ?? '')?.condiciones.push(condicionDeLaFila(fila));
  }
  for (const { trabajador_id, desde, hasta } of await aprobadosDe(pedido)) {
    resultado.get(trabajador_id)?.periodosAprobados.push({ desde, hasta });
  }
}

export class LectorDeComisionesGuardadasDrizzle implements LectorDeComisionesGuardadas {
  async de(pedido: PedidoDeComisionesGuardadas): Promise<Map<string, ComisionesGuardadas>> {
    const { trabajadorIds } = pedido;
    const resultado = new Map(trabajadorIds.map((id) => [id, vacio()]));
    if (trabajadorIds.length === 0) return resultado;
    await anotarLoVigente(resultado, pedido);
    for (const fila of await pagadas(pedido)) {
      const suyo = resultado.get(fila.trabajador_id);
      if (suyo) anotarPagada(suyo, fila);
    }
    return resultado;
  }

  async conComisionesCambiadas(planillaId: string, calculadaEn: Date): Promise<ComisionesCambiadas[]> {
    const consulta = sql`select trabajador_id, mismo_asueto
      from planilla.con_comisiones_cambiadas(${planillaId}::uuid, ${calculadaEn.toISOString()}::timestamptz)`;
    const filas = await transaccionEnCurso().execute<{ trabajador_id: string; mismo_asueto: boolean }>(consulta);
    return filas.rows.map((fila) => ({ trabajadorId: fila.trabajador_id, mismoAsueto: fila.mismo_asueto }));
  }

  async asuetosDeLaPlanilla(planillaId: string): Promise<AsuetoEnRecibo[]> {
    const filas = await transaccionEnCurso()
      .select({
        trabajadorId: recibos.trabajadorId,
        fecha: lineasDeRecibo.fechaDelAsueto,
        monto: lineasDeRecibo.monto,
      })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .innerJoin(conceptos, eq(conceptos.id, lineasDeRecibo.conceptoId))
      .where(and(eq(recibos.planillaId, planillaId), eq(conceptos.claveDeSistema, ASUETO_DE_COMISION)));
    return filas.map(({ trabajadorId, fecha, monto }) => ({ trabajadorId, fecha: fecha!, monto: aCentavos(monto) }));
  }
}
