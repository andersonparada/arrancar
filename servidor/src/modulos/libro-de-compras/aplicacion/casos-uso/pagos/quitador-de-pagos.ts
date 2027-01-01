import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { PagoDeCompraAnulado, RetencionAbsorbidaAnulada } from '../../../dominio/eventos-de-pago.js';
import { ANULE_LA_SALIDA_A_MANO } from '../../../dominio/avisos-del-dinero-guardado.js';
import type { PagoGuardado, RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import type { DineroDeshecho, EfectivoDelPago } from './efectivo-del-pago.js';

export interface DependenciasDelQuitador {
  pagos: RepositorioDePagos;
  reloj: Reloj;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  efectivo: EfectivoDelPago;
}

export interface BajaDePago {
  pago: PagoGuardado;
  motivo: string;
  accion: 'quitar' | 'corregir' | 'anular';
  /** Al corregir: el día real del pago nuevo, si también moverá el dinero guardado. */
  fechaDelReemplazo?: string | undefined;
}

/**
 * Deja un pago anulado (con rastro) y revierte sus partidas; si venía de una aclaración, también la del pago aclarado. La
 * baja de cada partida lleva la fecha de su pago, no la de hoy: el libro olvida el pago en todos los cortes y, con el mes
 * cerrado, Contabilidad la lleva al primer día abierto desde esa fecha (como el pago que lo corrige) y la concilia.
 */
export class QuitadorDePagos {
  constructor(private readonly dependencias: DependenciasDelQuitador) {}

  /** @returns lo que pasa con el dinero guardado, o lo que queda por hacer a mano. */
  async quitar(operador: Operador, baja: BajaDePago): Promise<DineroDeshecho> {
    const { pago, motivo, accion } = baja;
    const { pagos, auditoria, publicadorEventos, reloj } = this.dependencias;
    await pagos.anular(pago.id, { anuladoPor: operador.usuarioId, motivo });
    await auditoria.registrar({
      recurso: 'libro-de-compras.pagos',
      registroId: pago.id,
      accion,
      anterior: pago,
      motivo,
    });
    const bajas = (await this.conSusAclarados(pago)).map(({ id: pagoId, fecha }) => ({
      ...{ pagoId, empresaId: operador.empresaId, documentoId: pago.documentoId, fecha },
    }));
    // La devolución de lo absorbido se asentó al anular la factura, no al pagar: se deshace con la fecha de hoy.
    const hoy = await reloj.hoy(operador);
    const revertida = await this.tieneReversionDeLoAbsorbido({ pago, motivo, accion });
    await publicadorEventos.publicar([
      ...bajas.map((baja) => new PagoDeCompraAnulado(baja)),
      ...(revertida ? bajas.map((baja) => new RetencionAbsorbidaAnulada({ ...baja, fecha: hoy })) : []),
    ]);
    return this.delGuardado(operador, baja);
  }

  /** Lo que el sistema sacó (o metió) se deshace solo; lo anotado a mano se recuerda. */
  private delGuardado(operador: Operador, baja: BajaDePago): Promise<DineroDeshecho> {
    const { pago } = baja;
    if (pago.conMovimientoGuardado) return this.dependencias.efectivo.deshacer(operador, baja);
    const avisos = pago.conDineroGuardado ? [ANULE_LA_SALIDA_A_MANO] : [];
    return Promise.resolve({ avisos, causaDeHoy: null });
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
  private async conSusAclarados(pago: PagoGuardado): Promise<PagoGuardado[]> {
    if (!pago.esAclaracion || pago.corrigeAId === null) return [pago];
    const aclarado = await this.dependencias.pagos.buscar(pago.corrigeAId);
    return aclarado ? [pago, ...(await this.conSusAclarados(aclarado))] : [pago];
  }
}
