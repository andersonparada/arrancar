import { and, desc, eq, isNull, sql, type SQL } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  DestinoDelPago,
  FiltroDePagos,
  OrigenContableDelPago,
  PagoPorRegistrar,
  PagoRegistrado,
  RepositorioDePagosDeRetenciones,
} from '../../aplicacion/puertos/puertos-de-pagos-de-retenciones.js';
import type { RenglonPorPagar } from '../../dominio/embargos/preparar-pago-de-retencion.js';
import { pagosDeRetenciones } from './pagos-de-retenciones.tablas.js';
import { renglonesDePagoDeRetencion } from './renglones-de-pago-de-retencion.tablas.js';
import { lista } from './retenciones.drizzle.js';

/** Cuántos pagos trae la lista: los más recientes. */
const MAXIMO_DE_PAGOS = 200;

const condicionesDe = ({ descuentoId, conEmbargos }: FiltroDePagos): SQL | undefined =>
  and(
    descuentoId === null ? undefined : eq(pagosDeRetenciones.descuentoId, descuentoId),
    // Solo el pago de un embargo lleva la orden.
    conEmbargos ? undefined : isNull(pagosDeRetenciones.descuentoId),
  );

const filaDe = ({ montoCentavos, beneficiarioId, ...pago }: PagoPorRegistrar) => ({
  ...pago,
  beneficiarioTerceroId: beneficiarioId,
  monto: deCentavos(montoCentavos),
});

export class PagosDeRetencionesDrizzle implements RepositorioDePagosDeRetenciones {
  async bloquear({ descuentoIds, lineaIds }: { descuentoIds: string[]; lineaIds: string[] }): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select planilla.bloquear_retenciones(${lista(descuentoIds)}, ${lista(lineaIds)})`,
    );
  }

  /** En un embargo manda la orden; en lo demás, al tercero con su nombre de hoy. */
  async destino(descuentoId: string): Promise<DestinoDelPago> {
    const { rows } = await transaccionEnCurso().execute<Record<keyof DestinoDelPago, string | null>>(sql`
      select coalesce(o.entrega_ordenada, 'al_beneficiario') as entrega,
             coalesce(o.receptor_ordenado, planilla.nombre_para_entregar(d.id)) as receptor,
             o.cuenta_de_entrega as "cuentaDeEntrega", planilla.nombre_para_entregar(d.id) as "nombreDeHoy",
             o.referencia
        from planilla.descuentos_programados d
        left join planilla.ordenes_de_embargo o on o.descuento_id = d.id
       where d.id = ${descuentoId}`);
    return rows[0] as unknown as DestinoDelPago;
  }

  /** Con `jsonb_to_recordset`: con `values`, miles de renglones pasan del máximo de parámetros (R13). */
  async guardar(pago: PagoPorRegistrar, renglones: readonly RenglonPorPagar[]): Promise<void> {
    await transaccionEnCurso().insert(pagosDeRetenciones).values(filaDe(pago));
    const filas = renglones.map((renglon) => ({
      linea_de_recibo_id: renglon.lineaId,
      descuento_id: renglon.descuentoId,
      localidad_id: renglon.localidadId,
      grupo_de_pago_id: renglon.grupoDePagoId,
      monto: deCentavos(renglon.montoCentavos),
      en_disputa_al_pagar: deCentavos(renglon.enDisputaCentavos),
      autorizacion_id: renglon.autorizacionId,
    }));
    await transaccionEnCurso().execute(sql`
      insert into planilla.renglones_de_pago_de_retencion (empresa_id, pago_id, beneficiario_acreditado_id,
        linea_de_recibo_id, descuento_id, localidad_id, grupo_de_pago_id, monto, en_disputa_al_pagar, autorizacion_id)
      select ${pago.empresaId}::uuid, ${pago.id}::uuid, ${pago.beneficiarioId}::uuid, r.*
        from jsonb_to_recordset(${JSON.stringify(filas)}::jsonb) as r(linea_de_recibo_id uuid, descuento_id uuid,
          localidad_id uuid, grupo_de_pago_id uuid, monto numeric, en_disputa_al_pagar numeric, autorizacion_id uuid)`);
  }

  async listar(filtro: FiltroDePagos): Promise<PagoRegistrado[]> {
    const ids = await transaccionEnCurso()
      .select({ id: pagosDeRetenciones.id })
      .from(pagosDeRetenciones)
      .where(condicionesDe(filtro))
      .orderBy(desc(pagosDeRetenciones.fecha), desc(pagosDeRetenciones.anio), desc(pagosDeRetenciones.numero))
      .limit(MAXIMO_DE_PAGOS);
    const pagos: PagoRegistrado[] = [];
    // De uno en uno: la transacción no admite dos consultas a la vez.
    for (const { id } of ids) pagos.push((await this.porId(id))!);
    return pagos;
  }

  async porId(id: string): Promise<PagoRegistrado | null> {
    const [fila] = await transaccionEnCurso()
      .select({ pago: pagosDeRetenciones, beneficiarioNombre: terceros.nombreMostrar })
      .from(pagosDeRetenciones)
      .leftJoin(terceros, eq(terceros.id, pagosDeRetenciones.beneficiarioTerceroId))
      .where(eq(pagosDeRetenciones.id, id));
    if (!fila) return null;
    const { monto, beneficiarioTerceroId, ...pago } = fila.pago;
    return {
      ...pago,
      beneficiarioId: beneficiarioTerceroId,
      beneficiarioNombre: fila.beneficiarioNombre,
      montoCentavos: aCentavos(monto),
      ...(await this.renglonesVisibles(id)),
    };
  }

  /** Los renglones que el alcance deja ver y si el pago tiene más líneas que esas. */
  private async renglonesVisibles(pagoId: string): Promise<Pick<PagoRegistrado, 'renglones' | 'incompleto'>> {
    const renglones = await this.renglonesDe(pagoId);
    const { rows } = await transaccionEnCurso().execute<{ lineas: string }>(
      sql`select planilla.lineas_de_la_retencion(null, ${pagoId})::text as lineas`,
    );
    const visibles = new Set(renglones.map(({ lineaId }) => lineaId));
    return { renglones, incompleto: Number(rows[0]!.lineas) > visibles.size };
  }

  private async renglonesDe(pagoId: string): Promise<PagoRegistrado['renglones']> {
    const filas = await transaccionEnCurso()
      .select({
        lineaId: renglonesDePagoDeRetencion.lineaDeReciboId,
        monto: renglonesDePagoDeRetencion.monto,
        autorizacionId: renglonesDePagoDeRetencion.autorizacionId,
      })
      .from(renglonesDePagoDeRetencion)
      .where(eq(renglonesDePagoDeRetencion.pagoId, pagoId));
    return filas.map(({ monto, ...renglon }) => ({ ...renglon, montoCentavos: aCentavos(monto) }));
  }

  async origenContable(pagoId: string): Promise<OrigenContableDelPago> {
    const { rows } = await transaccionEnCurso().execute<Record<keyof OrigenContableDelPago, string | null>>(sql`
      select d.clase, o.referencia
        from planilla.renglones_de_pago_de_retencion n
        join planilla.descuentos_programados d on d.id = n.descuento_id
        left join planilla.ordenes_de_embargo o on o.descuento_id = d.id
       where n.pago_id = ${pagoId}
       order by n.descuento_id
       limit 1`);
    return rows[0] as unknown as OrigenContableDelPago;
  }

  async anotarComprobante(id: string, { numero, fecha }: { numero: string; fecha: string }): Promise<void> {
    await transaccionEnCurso()
      .update(pagosDeRetenciones)
      .set({ comprobanteNumero: numero, comprobanteFecha: fecha })
      .where(eq(pagosDeRetenciones.id, id));
  }

  async anular(id: string, { fecha, motivo }: { fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(pagosDeRetenciones)
      .set({ estado: 'anulado', fechaDeAnulacion: fecha, motivoDeAnulacion: motivo })
      .where(eq(pagosDeRetenciones.id, id));
  }

  async respaldaAlguno(movimientoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ respalda: boolean }>(
      sql`select planilla.respalda_pago_de_retencion(${movimientoId}) as respalda`,
    );
    return rows[0]!.respalda;
  }
}
