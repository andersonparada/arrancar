import type { ParteRevisada } from '../../../dominio/devolucion-de-venta-directa.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RequiereCuentasPorCobrar, VentaConAbonos } from '../../../dominio/errores-de-credito.js';
import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import type { CobroDeVenta } from '../../puertos/puertos-de-venta-en-cartera.js';
import { anularUnRecibo } from '../cobros/anular-un-recibo.js';
import { bloquearCargosDe, exigirDineroSinMover } from '../cobros/candados-del-recibo.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

export const RECURSO_DE_DOCUMENTOS = 'cuentas-por-cobrar.documentos';

export interface AnulacionEnCartera {
  operador: Operador;
  venta: VentaParaAnular;
  motivo: string;
  hoy: string;
  /** Quién autorizó queda en cada recibo que se anula. */
  solicitud: { autorizacionId: string };
  /** De la venta sin caja: con qué se regresó el dinero de cada recibo directo. */
  regresos?: ReadonlyMap<string, ParteRevisada>;
}

/** Los recibos vigentes de la venta, ya bloqueados junto con su cargo. */
export type RecibosDeLaVenta = CobroDeVenta[];

/**
 * Al anular una venta se anulan sus recibos (pago inicial o anticipo) y su cargo. Si después entraron abonos u otros
 * movimientos, primero hay que anularlos; con la cartera apagada no se anula, para no dejar viva la deuda (§11.2).
 */
export class ReversionDeCartera {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /** Los candados, antes de mirar qué cuelga: primero los recibos y luego sus cargos, en orden de id. */
  async bloquear(venta: VentaParaAnular): Promise<RecibosDeLaVenta> {
    const { ventas, deshacer } = this.dependencias.cartera;
    const recibos = (await ventas.bloquearCobros(venta.id)).filter((recibo) => recibo.estado === 'vigente');
    const cobroIds = recibos.map((recibo) => recibo.cobroId);
    await bloquearCargosDe(deshacer, cobroIds, venta.cargoId ? [venta.cargoId] : []);
    return recibos;
  }

  /** @throws RequiereCuentasPorCobrar, VentaConAbonos, CobroConDevoluciones o CobroDepositado */
  async revertir(anulacion: AnulacionEnCartera, recibos: RecibosDeLaVenta): Promise<void> {
    const { venta } = anulacion;
    if (!venta.cargoId && recibos.length === 0) return;
    await this.exigirQueSePueda(venta, recibos);
    await this.anularRecibos(anulacion, recibos);
    // El cargo de una factura lo anula el Libro de ventas al anular su documento.
    if (venta.cargoId && venta.clase !== 'formal') await this.anularCargo(anulacion, venta.cargoId);
  }

  private async exigirQueSePueda(venta: VentaParaAnular, recibos: RecibosDeLaVenta): Promise<void> {
    if (!(await this.dependencias.paraVender.funciones())?.cartera) {
      throw new RequiereCuentasPorCobrar('Encienda la cartera para anular esta venta: dejó deuda o anticipo.');
    }
    const { ventas, deshacer } = this.dependencias.cartera;
    const cobroIds = recibos.map((recibo) => recibo.cobroId);
    const ajenos = await ventas.movimientosAjenos({ cargoId: venta.cargoId, cobroIds });
    if (ajenos.length > 0) {
      throw new VentaConAbonos(`Anule primero los movimientos posteriores a la venta: ${ajenos.join(', ')}.`);
    }
    await exigirDineroSinMover(deshacer, cobroIds);
  }

  private async anularRecibos(anulacion: AnulacionEnCartera, recibos: RecibosDeLaVenta) {
    const { operador, motivo, hoy, solicitud, regresos } = anulacion;
    const { autorizacionId } = solicitud;
    const { cartera, publicadorDeEventos } = this.dependencias;
    for (const { cobroId } of recibos) {
      const devueltoCon = regresos?.get(cobroId)?.devueltoCon;
      const pedido = { cobroId, motivo, fecha: hoy, autorizacionId, devueltoCon };
      const eventos = await anularUnRecibo(cartera.deshacer, operador, pedido);
      await publicadorDeEventos.publicar(eventos);
    }
  }

  private async anularCargo({ operador, venta, motivo }: AnulacionEnCartera, cargoId: string) {
    const { cartera, auditoria } = this.dependencias;
    await cartera.ventas.anularCargo(cargoId, { anuladoPor: operador.usuarioId, motivo });
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_DOCUMENTOS, registroId: cargoId, accion: 'anular', motivo },
      anterior: { ventaId: venta.id, total: venta.total, estado: 'vigente' },
    });
  }
}
