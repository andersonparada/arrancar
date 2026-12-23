import { and, asc, eq, getTableColumns, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { fechaDeEfecto } from '../../dominio/documento-por-cobrar.js';
import type { DatosDeLaBaja, RepositorioDeAnulacionDeCobros } from '../../aplicacion/puertos/puertos-de-anulacion.js';
import type { ReciboPorAnular, RecibosDelPago } from '../../aplicacion/puertos/puertos-de-venta-en-cartera.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobros } from './cobros.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

/**
 * La aplicación de la que viene (siguiendo `trasladada_de_id` hasta la primera) no se registró con el cobro: es de un
 * cruce o de otra transacción. El traslado por sí solo no la convierte en saldo a favor.
 */
const delSaldoAFavor = sql<boolean>`exists (
  with recursive cadena as (
    select o.trasladada_de_id, o.cruce_id, o.creado_en from cuentas_por_cobrar.aplicaciones_de_cobros o
      where o.id = cuentas_por_cobrar.aplicaciones_de_cobros.id
    union all
    select p.trasladada_de_id, p.cruce_id, p.creado_en from cuentas_por_cobrar.aplicaciones_de_cobros p
      join cadena h on p.id = h.trasladada_de_id
  )
  select 1 from cadena r where r.trasladada_de_id is null
    and (r.cruce_id is not null or r.creado_en <> cuentas_por_cobrar.cobros.creado_en))`;

/** Las líneas vigentes de un cobro, los recibos de un pago y su anulación (RLS por empresa). Nada se borra. */
export class AnulacionDeCobrosDrizzle implements RepositorioDeAnulacionDeCobros, RecibosDelPago {
  /** Bloqueados en orden de id: dos anulaciones a la vez del mismo pago hacen cola. */
  async delPago(cobroId: string): Promise<ReciboPorAnular[]> {
    const [cobro] = await transaccionEnCurso()
      .select({ grupo: cobros.grupoDePagoId })
      .from(cobros)
      .where(eq(cobros.id, cobroId));
    if (!cobro) return [];
    const filas = await transaccionEnCurso()
      .select({
        cobroId: cobros.id,
        clienteId: cobros.clienteId,
        numeroImpreso: cobros.numeroImpreso,
        estado: cobros.estado,
        monto: cobros.monto,
        movimientoDeCajaId: cobros.movimientoDeCajaId,
        ventaId: cobros.ventaId,
      })
      .from(cobros)
      .where(cobro.grupo ? eq(cobros.grupoDePagoId, cobro.grupo) : eq(cobros.id, cobroId))
      .orderBy(asc(cobros.id))
      .for('update');
    return filas.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavos(monto) }));
  }

  async aplicacionesVigentes(cobroId: string) {
    const filas = await transaccionEnCurso()
      .select({ ...getTableColumns(aplicacionesDeCobros), delSaldoAFavor })
      .from(aplicacionesDeCobros)
      .innerJoin(cobros, eq(cobros.id, aplicacionesDeCobros.cobroId))
      .where(and(eq(aplicacionesDeCobros.cobroId, cobroId), eq(aplicacionesDeCobros.vigente, true)));
    return filas.map(({ id, cargoId, monto, cruceId, fecha, delSaldoAFavor: delSaldo }) => ({
      id,
      cargoId,
      cruceId,
      fecha,
      delSaldoAFavor: delSaldo,
      montoCentavos: aCentavos(monto),
    }));
  }

  /** Una retención no guarda su fecha: se deduce con la misma regla que las aplicaciones. */
  async retencionesVigentes(cobroId: string) {
    const filas = await transaccionEnCurso()
      .select({
        linea: retencionesAplicadas,
        fechaDelCobro: cobros.fecha,
        cargo: { fechaEmision: documentosDeCartera.fechaEmision, ingresadoEl: documentosDeCartera.ingresadoEl },
      })
      .from(retencionesAplicadas)
      .innerJoin(cobros, eq(cobros.id, retencionesAplicadas.cobroId))
      .innerJoin(documentosDeCartera, eq(documentosDeCartera.id, retencionesAplicadas.cargoId))
      .where(and(eq(retencionesAplicadas.cobroId, cobroId), eq(retencionesAplicadas.vigente, true)));
    return filas.map(({ linea, fechaDelCobro, cargo }) => ({
      id: linea.id,
      cargoId: linea.cargoId,
      retencionRecibidaId: linea.retencionRecibidaId,
      montoCentavos: aCentavos(linea.monto),
      fecha: fechaDeEfecto(fechaDelCobro, cargo),
    }));
  }

  async anular(cobroId: string, { fecha, anuladoPor, motivo, autorizacionId }: DatosDeLaBaja) {
    const tx = transaccionEnCurso();
    const baja = { vigente: false, actualizadoEn: new Date() };
    // Solo lo que seguía vigente: lo ya quitado conserva su fecha de baja, que es la que leen los saldos al corte.
    await tx
      .update(aplicacionesDeCobros)
      .set(baja)
      .where(and(eq(aplicacionesDeCobros.cobroId, cobroId), eq(aplicacionesDeCobros.vigente, true)));
    await tx
      .update(retencionesAplicadas)
      .set(baja)
      .where(and(eq(retencionesAplicadas.cobroId, cobroId), eq(retencionesAplicadas.vigente, true)));
    await tx
      .update(cobros)
      .set({
        estado: 'anulado',
        fechaDeAnulacion: fecha,
        anuladoEn: new Date(),
        anuladoPor,
        motivoDeAnulacion: motivo,
        autorizacionDeAnulacionId: autorizacionId,
      })
      .where(eq(cobros.id, cobroId));
  }
}
