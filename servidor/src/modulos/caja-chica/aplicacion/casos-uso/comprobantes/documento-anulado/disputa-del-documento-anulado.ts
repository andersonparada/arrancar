import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { exigirEnDisputa, exigirParaDisputa } from '../../../../dominio/documento-anulado.js';
import type { ComprobanteDto } from '../../../dto/comprobantes.dto.js';
import type { DependenciasDeComprobantes } from '../dependencias-de-comprobantes.js';
import { ApoyoDelDocumentoAnulado, type PeticionConMotivo } from './apoyo-del-documento-anulado.js';

export interface PeticionDeDisputa extends PeticionConMotivo {
  /** Dónde está la prueba de pago (cheque, voucher, estado de cuenta…). */
  prueba: string;
}

/**
 * La empresa no reconoce la anulación (`comprobantes.resolver`): manda al Libro de compras la orden de abrir la disputa del
 * documento (motivo y prueba de pago; el libro fija hasta qué período se puede tomar el crédito) y el comprobante pasa de
 * «por resolver» a «en disputa». No toca el efectivo ni vuelve a dar crédito: el «a favor» llega con una FEL nueva, que se
 * registra como reemplazo. Audita `corregir`.
 */
export class PonerEnDisputa {
  private readonly apoyo: ApoyoDelDocumentoAnulado;

  constructor(dependencias: DependenciasDeComprobantes) {
    this.apoyo = new ApoyoDelDocumentoAnulado(dependencias);
  }

  /** @throws RecursoNoEncontrado, ComprobanteSinDocumentoAnulado, SituacionDelDocumentoNoPermite y los errores del libro */
  ejecutar(operador: Operador, pedido: PeticionDeDisputa): Promise<ComprobanteDto> {
    return this.apoyo.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const comprobante = await this.apoyo.bloquear(pedido.comprobanteId);
      exigirParaDisputa(comprobante);
      await this.apoyo.dependencias.disputas.abrir(operador, {
        documentoId: comprobante.documentoDeCompraId!,
        motivo: pedido.motivo,
        pruebaDePago: pedido.prueba,
      });
      const motivo = `En disputa, la empresa no reconoce la anulación (prueba: ${pedido.prueba}): ${pedido.motivo}`;
      return this.apoyo.auditar({ anterior: comprobante, accion: 'corregir', motivo });
    });
  }
}

/** Retira la disputa (no prosperó o se desistió): el libro la cierra y el comprobante vuelve a «por resolver». Audita `corregir`. */
export class QuitarDeDisputa {
  private readonly apoyo: ApoyoDelDocumentoAnulado;

  constructor(dependencias: DependenciasDeComprobantes) {
    this.apoyo = new ApoyoDelDocumentoAnulado(dependencias);
  }

  /** @throws RecursoNoEncontrado, ComprobanteSinDocumentoAnulado, SituacionDelDocumentoNoPermite y los errores del libro */
  ejecutar(operador: Operador, pedido: PeticionConMotivo): Promise<ComprobanteDto> {
    return this.apoyo.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const comprobante = await this.apoyo.bloquear(pedido.comprobanteId);
      exigirEnDisputa(comprobante);
      await this.apoyo.dependencias.disputas.retirar(operador, {
        documentoId: comprobante.documentoDeCompraId!,
        motivo: pedido.motivo,
      });
      const motivo = `La disputa se retiró: ${pedido.motivo}`;
      return this.apoyo.auditar({ anterior: comprobante, accion: 'corregir', motivo });
    });
  }
}
