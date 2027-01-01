import { and, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ComisionesGuardadas,
  LectorDeComisionesGuardadas,
  PedidoDeComisionesGuardadas,
} from '../../aplicacion/puertos/puertos-de-comisiones.js';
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
  despues: boolean;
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
async function pagadas(
  { planillaId, trabajadorIds }: Omit<PedidoDeComisionesGuardadas, 'rango'>,
  { desde, calculadaEn }: { desde: string; calculadaEn: Date | null },
): Promise<FilaPagada[]> {
  const consulta = sql`select trabajador_id, es_asueto, fecha::text, monto, periodo_desde::text, periodo_hasta::text,
      detalle, sin_asueto, coalesce(aprobada_en > ${calculadaEn?.toISOString() ?? null}::timestamptz, false) as despues
    from planilla.comisiones_y_asuetos_pagados(
      ${planillaId}::uuid, array[${listaDeIds(trabajadorIds)}]::uuid[], ${desde}::date)`;
  return (await transaccionEnCurso().execute<FilaPagada>(consulta)).rows;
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
  [campo in keyof ComisionesGuardadas]: ComisionesGuardadas[campo] extends readonly (infer T)[]
    ? T[]
    : Map<string, number>;
};

const vacio = (): Acumulado => ({ novedades: [], condiciones: [], comisiones: [], asuetosPagados: new Map() });

function anotarPagada(suyo: Acumulado, fila: FilaPagada): void {
  if (!fila.es_asueto) {
    suyo.comisiones.push(comisionPagada(fila));
    return;
  }
  const fecha = fila.fecha!;
  suyo.asuetosPagados.set(fecha, (suyo.asuetosPagados.get(fecha) ?? 0) + aCentavos(fila.monto));
}

/** Sus novedades y sus condiciones en el rango. */
async function anotarLoVigente(resultado: Map<string, Acumulado>, pedido: PedidoDeComisionesGuardadas): Promise<void> {
  for (const fila of await novedadesDe(pedido.trabajadorIds, pedido.rango)) {
    resultado.get(fila.trabajadorId)?.novedades.push(paraElMotor(fila, new Map()));
  }
  for (const fila of await condicionesDe(pedido)) {
    resultado.get(fila.trabajador_id ?? '')?.condiciones.push(condicionDeLaFila(fila));
  }
}

export class LectorDeComisionesGuardadasDrizzle implements LectorDeComisionesGuardadas {
  async de(pedido: PedidoDeComisionesGuardadas): Promise<Map<string, ComisionesGuardadas>> {
    const { trabajadorIds, rango } = pedido;
    const resultado = new Map(trabajadorIds.map((id) => [id, vacio()]));
    if (trabajadorIds.length === 0) return resultado;
    await anotarLoVigente(resultado, pedido);
    for (const fila of await pagadas(pedido, { desde: rango.desde, calculadaEn: null })) {
      const suyo = resultado.get(fila.trabajador_id);
      if (suyo) anotarPagada(suyo, fila);
    }
    return resultado;
  }

  async conAsuetoPagadoDespues(planillaId: string, calculadaEn: Date): Promise<string[]> {
    const propios = await transaccionEnCurso()
      .select({ trabajadorId: recibos.trabajadorId, fecha: lineasDeRecibo.fechaDelAsueto })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .innerJoin(conceptos, eq(conceptos.id, lineasDeRecibo.conceptoId))
      .where(and(eq(recibos.planillaId, planillaId), eq(conceptos.claveDeSistema, ASUETO_DE_COMISION)));
    if (propios.length === 0) return [];
    const trabajadorIds = [...new Set(propios.map(({ trabajadorId }) => trabajadorId))];
    const desde = propios.map(({ fecha }) => fecha!).sort()[0]!;
    const despues = await pagadas({ planillaId, trabajadorIds }, { desde, calculadaEn });
    const repetidos = despues.filter(
      (fila) =>
        fila.es_asueto &&
        fila.despues &&
        propios.some((propio) => propio.trabajadorId === fila.trabajador_id && propio.fecha === fila.fecha),
    );
    return [...new Set(repetidos.map(({ trabajador_id }) => trabajador_id))];
  }
}
