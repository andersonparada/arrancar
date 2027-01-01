import { and, asc, eq, ne, sql, type SQL } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CobroConSaldo } from '../../dominio/saldo-a-favor.js';
import type {
  AplicacionDeSaldo,
  AplicacionNuevaDeSaldo,
  SaldosDeCobros,
} from '../../aplicacion/puertos/puertos-de-saldo-a-favor.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobros } from './cobros.tablas.js';
import { devolucionesDeSaldo } from './devoluciones.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { ventas } from './ventas.tablas.js';

/** Lo aplicado y lo devuelto de un recibo (la columna va calificada: se usa en subconsultas). */
export const aplicadoDelCobro = sql`coalesce((select sum(a.monto) from ${aplicacionesDeCobros} a
  where a.cobro_id = cuentas_por_cobrar.cobros.id and a.vigente), 0)`;
export const devueltoDelCobro = sql`coalesce((select sum(v.monto) from ${devolucionesDeSaldo} v
  where v.cobro_id = cuentas_por_cobrar.cobros.id and v.vigente), 0)`;

const libre = sql<string>`(case when ${cobros.estado} = 'vigente' then ${cobros.monto} - ${aplicadoDelCobro} - ${devueltoDelCobro} else 0 end)::text`;

/**
 * El anticipo de un pedido sin entregar: nació de una venta que todavía no tiene cargo. El de control lleva el `venta_id`;
 * el de la factura certificada nace del Libro y solo la venta lo apunta. Se sabe sin mirar la caja (el número del pedido
 * puede no verse desde otra).
 */
const reservadoPara = sql<string | null>`case when ${cobros.estado} = 'vigente' and ${cobros.ventaId} is not null
  and ${cobros.naturalezaDeAnticipo} is not null
  and not exists (select 1 from ${documentosDeCartera} d where d.venta_id = cuentas_por_cobrar.cobros.venta_id)
  and not cuentas_por_cobrar.venta_con_cargo(cuentas_por_cobrar.cobros.venta_id)
  then coalesce((select v.numero_impreso from ${ventas} v where v.id = cuentas_por_cobrar.cobros.venta_id), 'sin entregar')
  end`;

type Fila = typeof aplicacionesDeCobros.$inferSelect;

const aplicacionDeFila = (fila: Fila): AplicacionDeSaldo => ({
  id: fila.id,
  cobroId: fila.cobroId,
  cargoId: fila.cargoId,
  clienteId: fila.clienteId,
  montoCentavos: aCentavos(fila.monto),
  fecha: fila.fecha,
  cruceId: fila.cruceId,
  vigente: fila.vigente,
});

/** Los recibos por su saldo a favor y sus aplicaciones. La seguridad por empresa (RLS) limita las filas. */
export class SaldosDeCobrosDrizzle implements SaldosDeCobros {
  async bloquear(cobroId: string): Promise<CobroConSaldo | null> {
    const tx = transaccionEnCurso();
    const [bloqueado] = await tx.select({ id: cobros.id }).from(cobros).where(eq(cobros.id, cobroId)).for('update');
    if (!bloqueado) return null;
    const [fila] = await this.leer(eq(cobros.id, cobroId));
    return fila ?? null;
  }

  async conSaldoDelCliente(clienteId: string): Promise<CobroConSaldo[]> {
    const donde = and(
      eq(cobros.clienteId, clienteId),
      eq(cobros.estado, 'vigente'),
      ne(cobros.forma, 'cuenta_de_apertura'),
    );
    const filas = await this.leer(donde);
    return filas.filter(({ libreCentavos }) => libreCentavos > 0);
  }

  async cargosAplicados(cobroId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ cargoId: aplicacionesDeCobros.cargoId })
      .from(aplicacionesDeCobros)
      .where(and(eq(aplicacionesDeCobros.cobroId, cobroId), eq(aplicacionesDeCobros.vigente, true)));
    return filas.map(({ cargoId }) => cargoId);
  }

  async agregarAplicaciones(nuevas: readonly AplicacionNuevaDeSaldo[]): Promise<void> {
    if (nuevas.length === 0) return;
    const { empresaId } = contextoEnCurso();
    await transaccionEnCurso()
      .insert(aplicacionesDeCobros)
      .values(nuevas.map(({ montoCentavos, ...resto }) => ({ ...resto, empresaId, monto: deCentavos(montoCentavos) })));
  }

  async buscarAplicacion(id: string, bloquear: boolean): Promise<AplicacionDeSaldo | null> {
    const consulta = transaccionEnCurso().select().from(aplicacionesDeCobros).where(eq(aplicacionesDeCobros.id, id));
    const [fila] = await (bloquear ? consulta.for('update') : consulta);
    return fila ? aplicacionDeFila(fila) : null;
  }

  async desactivarAplicacion(id: string): Promise<void> {
    await transaccionEnCurso()
      .update(aplicacionesDeCobros)
      .set({ vigente: false, actualizadoEn: new Date() })
      .where(eq(aplicacionesDeCobros.id, id));
  }

  async aplicacionesDelCargo(cargoId: string): Promise<AplicacionDeSaldo[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(aplicacionesDeCobros)
      .where(and(eq(aplicacionesDeCobros.cargoId, cargoId), eq(aplicacionesDeCobros.vigente, true)))
      .orderBy(asc(aplicacionesDeCobros.cobroId));
    return filas.map(aplicacionDeFila);
  }

  async bloquearCobrosDelDocumento(documentoDeLibroId: string): Promise<void> {
    const aplicados = sql`(select a.cobro_id from ${aplicacionesDeCobros} a
      join ${documentosDeCartera} d on d.id = a.cargo_id
      where a.vigente and d.documento_id = ${documentoDeLibroId} and (d.origen = 'sin_auxiliar'
        or exists (select 1 from ${documentosDeCartera} s where s.sustituido_por_id = d.id)))`;
    await transaccionEnCurso()
      .select({ id: cobros.id })
      .from(cobros)
      .where(sql`${cobros.id} in ${aplicados}`)
      .orderBy(asc(cobros.id))
      .for('update');
  }

  private async leer(donde: SQL | undefined): Promise<CobroConSaldo[]> {
    const filas = await transaccionEnCurso()
      .select({ cobro: cobros, libre, reservadoPara })
      .from(cobros)
      .where(donde)
      .orderBy(asc(cobros.fecha), asc(cobros.numero));
    return filas.map(({ cobro, libre: texto, reservadoPara: pedido }) => ({
      ventaId: cobro.ventaId,
      reservadoPara: pedido,
      id: cobro.id,
      clienteId: cobro.clienteId,
      numeroImpreso: cobro.numeroImpreso,
      forma: cobro.forma,
      medio: cobro.medio,
      estado: cobro.estado,
      fecha: cobro.fecha,
      montoCentavos: aCentavos(cobro.monto),
      movimientoId: cobro.movimientoId,
      depositoDeEfectivoId: cobro.depositoDeEfectivoId,
      libreCentavos: aCentavos(texto),
      esDeControl: cobro.claseDeRecibo === 'pago_de_control',
      enGrupo: cobro.grupoDePagoId !== null,
      creadoPor: cobro.creadoPor,
    }));
  }
}
