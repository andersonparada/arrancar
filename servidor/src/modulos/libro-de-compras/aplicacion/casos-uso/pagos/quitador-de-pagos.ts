import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { PagoDeCompraAnulado, RetencionAbsorbidaAnulada } from '../../../dominio/eventos-de-pago.js';
import type { PagoGuardado, RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';

export interface DependenciasDelQuitador {
  pagos: RepositorioDePagos;
  reloj: Reloj;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
}

export interface BajaDePago {
  pago: PagoGuardado;
  motivo: string;
  accion: 'quitar' | 'corregir' | 'anular';
}

/** Deja un pago anulado (con rastro) y revierte sus partidas; si venía de una aclaración, también la del pago aclarado. */
export class QuitadorDePagos {
  constructor(private readonly dependencias: DependenciasDelQuitador) {}

  async quitar(operador: Operador, { pago, motivo, accion }: BajaDePago): Promise<void> {
    const { pagos, auditoria, publicadorEventos, reloj } = this.dependencias;
    await pagos.anular(pago.id, { anuladoPor: operador.usuarioId, motivo });
    await auditoria.registrar({
      recurso: 'libro-de-compras.pagos',
      registroId: pago.id,
      accion,
      anterior: pago,
      motivo,
    });
    const fecha = await reloj.hoy(operador);
    const bajas = (await this.conSusAclarados(pago)).map((pagoId) => ({
      ...{ pagoId, empresaId: operador.empresaId, documentoId: pago.documentoId, fecha },
    }));
    const revertida = await this.tieneReversionDeLoAbsorbido({ pago, motivo, accion });
    await publicadorEventos.publicar([
      ...bajas.map((baja) => new PagoDeCompraAnulado(baja)),
      ...(revertida ? bajas.map((baja) => new RetencionAbsorbidaAnulada(baja)) : []),
    ]);
  }

  /**
   * Quitar o corregir el pago de una factura ya anulada también deshace lo que la anulación devolvió a Proveedores. Con
   * «Nunca se pagó» (`anular`) no hubo tal devolución.
   */
  private async tieneReversionDeLoAbsorbido({ pago, accion }: BajaDePago): Promise<boolean> {
    if (accion === 'anular' || pago.tratoDeLaRetencion !== 'absorbida') return false;
    return (await this.dependencias.pagos.bloquearDocumento(pago.documentoId))?.anulado === true;
  }

  /** El pago y, si es una aclaración, los que aclaró: cada uno tiene su partida. */
  private async conSusAclarados(pago: PagoGuardado): Promise<string[]> {
    if (!pago.esAclaracion || pago.corrigeAId === null) return [pago.id];
    const aclarado = await this.dependencias.pagos.buscar(pago.corrigeAId);
    return aclarado ? [pago.id, ...(await this.conSusAclarados(aclarado))] : [pago.id];
  }
}
