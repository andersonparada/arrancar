import { anticiposPorPagarSinAsignar } from './anticipos-sin-asignar.drizzle.js';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConsultasDePagos,
  CuentaBancariaDelTrabajador,
  FiltroDePagos,
} from '../../aplicacion/puertos/puertos-de-pagos.js';
import { anotadoEn, hayIsrEn, ligasDelPago, periodosDeLosRecibos } from './consultas-de-correccion.drizzle.js';
import type { PagoDePlanilla, ReciboPorPagar, RetiroDePlanilla } from '../../dominio/pagos/datos-de-pago.js';
import { retiroDePlanilla } from './pagos.mapeadores.js';
import { pagos } from './pagos.tablas.js';
import { pagosConSusRecibos } from './repositorio-de-pagos.drizzle.js';
import { planillas } from './planillas.tablas.js';
import { columnasDelRecibo, recibos } from './recibos.tablas.js';
import { retirosDeEfectivo } from './retiros-de-efectivo.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

/** Lo repartido de un retiro, de toda la empresa (`planilla.repartido_del_retiro`). */
async function repartidoEnElRetiro(retiroId: string) {
  const { rows } = await transaccionEnCurso().execute<{ a_recibos: string; a_anticipos: string }>(
    sql`select a_recibos, a_anticipos from planilla.repartido_del_retiro(${retiroId}::uuid)`,
  );
  return { recibos: aCentavos(rows[0]?.a_recibos ?? '0'), anticipos: aCentavos(rows[0]?.a_anticipos ?? '0') };
}

/** Lee pagos, retiros y recibos con la seguridad por empresa, localidad y grupo (RLS) de la base. */
export class ConsultasDePagosDrizzle implements ConsultasDePagos {
  /** Se bloquean primero los recibos: dos pagos a la vez del mismo recibo esperan uno al otro. */
  private async bloquear(ids: readonly string[]): Promise<void> {
    const lista = sql.join(
      ids.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    await transaccionEnCurso().execute(sql`select id from planilla.recibos where id in (${lista}) for update`);
  }

  async recibosPorPagar(ids: readonly string[]): Promise<ReciboPorPagar[]> {
    await this.bloquear(ids);
    const filas = await transaccionEnCurso()
      .select({ recibo: columnasDelRecibo(), estadoDeLaPlanilla: planillas.estado, nombre: terceros.nombreMostrar })
      .from(recibos)
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(inArray(recibos.id, [...ids]));
    return filas.map(({ recibo, estadoDeLaPlanilla, nombre }) => ({
      reciboId: recibo.id,
      planillaId: recibo.planillaId,
      estadoDeLaPlanilla,
      trabajadorId: recibo.trabajadorId,
      nombreDelTrabajador: nombre,
      vigente: recibo.vigente,
      estadoDePago: recibo.estadoDePago,
      netoCentavos: aCentavos(recibo.neto),
    }));
  }

  periodosDe(reciboIds: readonly string[]) {
    return periodosDeLosRecibos(reciboIds);
  }

  async alcanceDe(ids: readonly string[]) {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id, localidadId: recibos.localidadId, grupoDePagoId: recibos.grupoDePagoId })
      .from(recibos)
      .where(inArray(recibos.id, [...ids]));
    return new Map(filas.map(({ id, ...alcance }) => [id, alcance]));
  }

  async cuentasDe(trabajadorIds: readonly string[]): Promise<Map<string, CuentaBancariaDelTrabajador>> {
    if (trabajadorIds.length === 0) return new Map();
    const transaccion = transaccionEnCurso();
    const filas = await transaccion
      .select({ trabajador: trabajadores, nombre: terceros.nombreMostrar })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(inArray(trabajadores.id, [...trabajadorIds]));
    const repetidas = await this.cuentasRepetidas(trabajadorIds);
    return new Map(
      filas.map(({ trabajador, nombre }) => [
        trabajador.id,
        {
          nombre,
          banco: trabajador.banco,
          tipoDeCuenta: trabajador.tipoDeCuenta,
          numeroDeCuenta: trabajador.numeroDeCuenta,
          cuentaCambiadaEn: trabajador.cuentaCambiadaEn,
          cuentaRepetida: repetidas.has(trabajador.id),
        },
      ]),
    );
  }

  async recibosPorPagarDeLaPlanilla(planillaId: string): Promise<number> {
    const respuesta = await transaccionEnCurso().execute<{ total: number }>(
      sql`select planilla.recibos_por_pagar_de_la_planilla(${planillaId}::uuid) as total`,
    );
    return Number(respuesta.rows[0]?.total ?? 0);
  }

  async planillasDe(reciboIds: readonly string[]): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ planillaId: recibos.planillaId })
      .from(recibos)
      .where(inArray(recibos.id, [...reciboIds]));
    return filas.map(({ planillaId }) => planillaId);
  }

  async listar(filtro: FiltroDePagos): Promise<PagoDePlanilla[]> {
    const condiciones = [
      filtro.estado ? eq(pagos.estado, filtro.estado) : undefined,
      filtro.retiroId ? eq(pagos.retiroId, filtro.retiroId) : undefined,
      filtro.planillaId
        ? sql`${pagos.id} in (select pr.pago_id from planilla.pagos_de_recibos pr join planilla.recibos r on r.id = pr.recibo_id where r.planilla_id = ${filtro.planillaId})`
        : undefined,
    ];
    const filas = await transaccionEnCurso()
      .select()
      .from(pagos)
      .where(and(...condiciones))
      .orderBy(desc(pagos.fecha), desc(pagos.numero))
      .limit(200);
    return pagosConSusRecibos(filas);
  }

  anotadoEn = anotadoEn;

  ligasDe = ligasDelPago;

  tienenIsr = hayIsrEn;

  async nombresDeTrabajadores(ids: readonly string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: trabajadores.id, nombre: terceros.nombreMostrar })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(inArray(trabajadores.id, [...ids]));
    return new Map(filas.map(({ id, nombre }) => [id, nombre]));
  }

  async repartidoDelRetiro(retiroId: string): Promise<number> {
    return (await this.repartidoDe([retiroId])).get(retiroId) ?? 0;
  }

  async recibosDeLosPagos(pagoIds: readonly string[]): Promise<Map<string, number>> {
    if (pagoIds.length === 0) return new Map();
    const ids = sql.join(
      pagoIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const respuesta = await transaccionEnCurso().execute<{ pago_id: string; total: number }>(
      sql`select pago_id, total from planilla.recibos_de_los_pagos(array[${ids}]::uuid[])`,
    );
    return new Map(respuesta.rows.map(({ pago_id, total }) => [pago_id, Number(total)]));
  }

  async entregasPendientesDelRetiro(retiroId: string): Promise<number> {
    const respuesta = await transaccionEnCurso().execute<{ total: number }>(
      sql`select planilla.entregas_pendientes_del_retiro(${retiroId}::uuid) as total`,
    );
    return Number(respuesta.rows[0]?.total ?? 0);
  }

  async listarRetiros(filtro: { estado?: RetiroDePlanilla['estado'] }): Promise<RetiroDePlanilla[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(retirosDeEfectivo)
      .where(filtro.estado ? eq(retirosDeEfectivo.estado, filtro.estado) : undefined)
      .orderBy(desc(retirosDeEfectivo.fecha), desc(retirosDeEfectivo.numero))
      .limit(200);
    return filas.map(retiroDePlanilla);
  }

  async netoPorPagarAprobado(): Promise<number> {
    const respuesta = await transaccionEnCurso().execute<{ total: string }>(sql`
      select coalesce(sum(neto), 0)::numeric(14,2)::text as total from (
        select r.neto from planilla.recibos r join planilla.planillas p on p.id = r.planilla_id
         where r.vigente and r.estado_de_pago = 'pendiente' and r.neto > 0 and p.estado = 'aprobada'
           for update of r
      ) pendientes`);
    return aCentavos(respuesta.rows[0]?.total ?? '0') + (await anticiposPorPagarSinAsignar());
  }

  anticiposPorPagarRegistradosPor(usuarioIds: readonly string[]): Promise<number> {
    return anticiposPorPagarSinAsignar(usuarioIds);
  }

  /** Lo apartado se mide de toda la empresa (`repartido_del_retiro`): las entregas solo muestran lo que la persona ve. */
  async sinRepartirEnRetirosAbiertos(): Promise<number> {
    const respuesta = await transaccionEnCurso().execute<{ total: string }>(sql`
      select coalesce(sum(e.monto - r.a_recibos - r.a_anticipos), 0)::numeric(14,2)::text as total
        from planilla.retiros_de_efectivo e
        cross join lateral planilla.repartido_del_retiro(e.id) r
       where e.estado = 'abierto'`);
    return aCentavos(respuesta.rows[0]?.total ?? '0');
  }

  async anticiposDelRetiro(retiroId: string): Promise<number> {
    return (await repartidoEnElRetiro(retiroId)).anticipos;
  }

  async repartidoDe(retiroIds: readonly string[]): Promise<Map<string, number>> {
    const totales = new Map<string, number>();
    for (const retiroId of retiroIds) {
      const { recibos: aRecibos, anticipos } = await repartidoEnElRetiro(retiroId);
      totales.set(retiroId, aRecibos + anticipos);
    }
    return totales;
  }

  /** Los trabajadores que comparten banco y cuenta con otro de la empresa (`planilla.trabajadores_con_cuenta_repetida`). */
  private async cuentasRepetidas(trabajadorIds: readonly string[]): Promise<Set<string>> {
    const ids = sql.join(
      trabajadorIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const respuesta = await transaccionEnCurso().execute<{ trabajador_id: string }>(
      sql`select trabajador_id from planilla.trabajadores_con_cuenta_repetida(array[${ids}]::uuid[])`,
    );
    return new Set(respuesta.rows.map(({ trabajador_id }) => trabajador_id));
  }
}
