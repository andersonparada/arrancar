import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RequiereCuentasPorCobrar, VentaConAbonos } from '../../../dominio/errores-de-credito.js';
import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import type { CobroDeVenta } from '../../puertos/puertos-de-venta-en-cartera.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

export const RECURSO_DE_COBROS = 'cuentas-por-cobrar.cobros';
export const RECURSO_DE_DOCUMENTOS = 'cuentas-por-cobrar.documentos';

export interface AnulacionEnCartera {
  operador: Operador;
  venta: VentaParaAnular;
  motivo: string;
  hoy: string;
}

/**
 * Al anular una venta se anulan sus recibos (pago inicial o anticipo) y su cargo. Si después entraron abonos u otros
 * movimientos, primero hay que anularlos; con la cartera apagada no se anula, para no dejar viva la deuda (§11.2).
 */
export class ReversionDeCartera {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /** @throws RequiereCuentasPorCobrar o VentaConAbonos */
  async revertir(anulacion: AnulacionEnCartera): Promise<void> {
    const { venta } = anulacion;
    const { ventas } = this.dependencias.cartera;
    const recibos = (await ventas.cobrosDeLaVenta(venta.id)).filter((recibo) => recibo.estado === 'vigente');
    if (!venta.cargoId && recibos.length === 0) return;
    if (!(await this.dependencias.paraVender.funciones())?.cartera) {
      throw new RequiereCuentasPorCobrar('Encienda la cartera para anular esta venta: dejó deuda o anticipo.');
    }
    const cobroIds = recibos.map((recibo) => recibo.cobroId);
    const ajenos = await ventas.movimientosAjenos({ cargoId: venta.cargoId, cobroIds });
    if (ajenos.length > 0) {
      throw new VentaConAbonos(`Anule primero los movimientos posteriores a la venta: ${ajenos.join(', ')}.`);
    }
    await this.anularRecibos(anulacion, recibos);
    if (venta.cargoId) await this.anularCargo(anulacion, venta.cargoId);
  }

  private async anularRecibos({ operador, motivo, hoy }: AnulacionEnCartera, recibos: CobroDeVenta[]) {
    if (recibos.length === 0) return;
    const { cartera, auditoria } = this.dependencias;
    await cartera.anulacion.anular(
      recibos.map((recibo) => recibo.cobroId),
      { anuladoPor: operador.usuarioId, motivo, fecha: hoy },
    );
    for (const recibo of recibos) {
      await auditoria.registrar({
        ...{ recurso: RECURSO_DE_COBROS, registroId: recibo.cobroId, accion: 'anular', motivo },
        anterior: recibo,
      });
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
