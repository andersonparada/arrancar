import type { AnulacionContable } from '../../../../core/contratos/planilla.contratos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDelPagoEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import { PagoAnulado, PagoRegistrado } from '../../../dominio/pagos/eventos-de-pago.js';
import type { PagoDePlanilla, ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { exigirIdsDeRecibos, exigirReciboPagable } from '../../../dominio/pagos/reglas-de-pago.js';
import { FiniquitoConEmbargoSinConsiderar } from '../../../dominio/pagos/errores-de-embargo-al-pagar.js';
import type { PagoPorGuardar } from '../../puertos/puertos-de-pagos.js';
import { planillaParaModificar } from '../planillas/dependencias-de-planillas.js';
import { RECURSO_DE_PAGOS, type DependenciasDePagos } from './dependencias-de-pagos.js';

/**
 * Lo que se informa de un pago en sus eventos: la cuenta del movimiento de Bancos (A1) y el detalle por recibo para el
 * auxiliar de sueldos por pagar, con el tercero solo si la empresa lo pide.
 */
export async function datosDelEventoDePago(
  dependencias: Pick<DependenciasDePagos, 'bancos' | 'politicasContables'>,
  datos: { operador: Operador; pago: PagoDePlanilla },
): Promise<DatosDelPagoEnElEvento> {
  const { operador, pago } = datos;
  const politica = await dependencias.politicasContables.leer(operador);
  const conTercero = politica.detalleDeSueldosPorPagar === 'por_trabajador';
  const cuentaBancariaId = pago.movimientoId ? await dependencias.bancos.cuentaDelMovimiento(pago.movimientoId) : null;
  return {
    empresaId: operador.empresaId,
    pagoId: pago.id,
    numero: pago.numero,
    anio: pago.anio,
    forma: pago.forma,
    fecha: pago.fecha,
    movimientoId: pago.movimientoId,
    cuentaBancariaId,
    retiroId: pago.retiroId,
    montoCentavos: pago.montoCentavos,
    recibos: pago.recibos
      .filter(({ vigente }) => vigente)
      .map((recibo) => ({ ...recibo, terceroId: conTercero ? recibo.terceroId : null })),
  };
}

/**
 * Lo común a todas las formas de pagar: pedir los recibos con su candado, guardar el pago, pasar las planillas a
 * `pagada` cuando ya no les queda un recibo pendiente (o devolverlas a `aprobada` al anular) y dejar la auditoría y el
 * evento en la misma transacción.
 */
export class RegistradorDePagos {
  constructor(private readonly dependencias: DependenciasDePagos) {}

  /**
   * Los recibos pedidos, en el orden en que se pidieron, con el candado de su planilla y de cada recibo y ya revisados:
   * una vez, de planilla aprobada, vigentes y con algo que pagar.
   * @throws RecibosDelPagoInvalidos, RecursoNoEncontrado, ReciboYaPagado, ReciboNoPagable o
   *   FiniquitoConEmbargoSinConsiderar.
   */
  async recibosPagables(ids: readonly string[]): Promise<ReciboPorPagar[]> {
    exigirIdsDeRecibos(ids);
    const { consultas, planillas } = this.dependencias;
    for (const planillaId of (await consultas.planillasDe(ids)).sort())
      await planillaParaModificar(planillas, planillaId);
    const encontrados = await consultas.recibosPorPagar(ids);
    if (encontrados.length !== ids.length) throw new RecursoNoEncontrado('El recibo');
    const porId = new Map(encontrados.map((recibo) => [recibo.reciboId, recibo]));
    const pedidos = ids.map((id) => porId.get(id)!);
    pedidos.forEach(exigirReciboPagable);
    await this.exigirEmbargosConsiderados(pedidos);
    return pedidos;
  }

  /** Con los datos de hoy: la orden que llegó o cambió después de calcular el finiquito detiene su pago. */
  private async exigirEmbargosConsiderados(pedidos: readonly ReciboPorPagar[]): Promise<void> {
    const sin = await this.dependencias.embargosDelFiniquito.recibosSinConsiderar(pedidos.map((r) => r.reciboId));
    if (sin.length === 0) return;
    const nombres = pedidos.filter((r) => sin.includes(r.reciboId)).map((r) => r.nombreDelTrabajador);
    throw new FiniquitoConEmbargoSinConsiderar([...new Set(nombres)]);
  }

  /** Guarda el pago, pasa a pagadas las planillas que ya no tienen recibos pendientes y deja el rastro y el evento. */
  async guardar(operador: Operador, pago: PagoPorGuardar): Promise<PagoDePlanilla> {
    const { pagos, auditoria, eventos } = this.dependencias;
    await pagos.agregar(pago);
    await this.actualizarPlanillas(
      pago.recibos.map(({ recibo }) => recibo.planillaId),
      true,
    );
    const guardado = (await pagos.buscar(pago.id))!;
    await auditoria.registrar({ recurso: RECURSO_DE_PAGOS, registroId: pago.id, accion: 'pagar', anterior: guardado });
    await eventos.publicar([
      new PagoRegistrado({
        ...(await datosDelEventoDePago(this.dependencias, { operador, pago: guardado })),
        ...(pago.glosa && { correccion: pago.glosa }),
      }),
    ]);
    return guardado;
  }

  /**
   * Las planillas de esos recibos: con `pagadas` pasan a `pagada` solo si ya no les queda ningún recibo pendiente (se
   * cuenta sin limitar por alcance); sin `pagadas`, vuelven a `aprobada`.
   */
  async actualizarPlanillas(planillaIds: readonly string[], pagadas: boolean): Promise<void> {
    const { planillas, consultas } = this.dependencias;
    for (const planillaId of new Set(planillaIds)) {
      const planilla = await planillaParaModificar(planillas, planillaId);
      const completa = pagadas && (await consultas.recibosPorPagarDeLaPlanilla(planillaId)) === 0;
      planilla.marcarPagada(completa);
      await planillas.guardar(planilla);
    }
  }

  /** El evento de la anulación de un pago, con la fecha contable de la reversa y cómo lo anuló Bancos. */
  async eventoDeAnulacion(
    operador: Operador,
    pago: PagoDePlanilla,
    anulacion: AnulacionContable & Pick<DatosDelPagoEnElEvento, 'correccion'>,
  ): Promise<PagoAnulado> {
    return new PagoAnulado({
      ...(await datosDelEventoDePago(this.dependencias, { operador, pago })),
      ...anulacion,
    });
  }
}
