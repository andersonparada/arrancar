import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentoDeVentaParaDestino } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import { diaDeEntrada, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { RegularizacionConCastigo } from '../../../dominio/errores.js';
import {
  exigirCargosTrasladables,
  MOTIVO_DEL_TRASLADO_DE_AJUSTE,
  vencimientoMasAntiguo,
} from '../../../dominio/traslado-de-deuda.js';
import { datosDeDocumentoDto } from '../../dto/documento-por-cobrar.dto.js';
import type { RepositorioDeDocumentos, TrasladosDeDeuda } from '../../puertos/puertos-de-documentos.js';

/** Los comprobantes de control ya revisados y bloqueados, con el vencimiento que la factura hereda. */
export interface CargosPorTrasladar {
  cargos: DocumentoPorCobrar[];
  vencimiento: string;
  /**
   * Desde cuándo la factura cuenta en la cartera: su emisión o, si los comprobantes ya habían estado en otra factura
   * anulada, el día en que ese tramo terminó; así los tramos nunca se enciman (VCJ-9).
   */
  entrada: string;
}

/**
 * Traslada la deuda de los comprobantes de control a la factura que los regulariza (§6.4): se revisa y bloquea antes
 * de guardarla (para que nazca con el vencimiento más antiguo) y se mueve después. Cada comprobante queda
 * `sustituido` desde que la factura entra a la cartera, con su rastro en la auditoría, en la misma transacción.
 */
export class TrasladoDeLaDeuda {
  constructor(
    private readonly dependencias: {
      documentos: RepositorioDeDocumentos;
      traslados: TrasladosDeDeuda;
      auditoria: Auditoria;
    },
  ) {}

  /** `null` si la factura no regulariza nada. @throws CargosNoTrasladables, TrasladoQueNoCuadra, RegularizacionConCastigo */
  async preparar(documento: DocumentoDeVentaParaDestino): Promise<CargosPorTrasladar | null> {
    const pedidos = documento.sustituyeCargos ?? [];
    if (pedidos.length === 0) return null;
    await this.dependencias.traslados.bloquearCobros(pedidos);
    const cargos = await this.dependencias.documentos.buscarVarios(pedidos);
    exigirCargosTrasladables(documento, { pedidos, cargos });
    if (await this.dependencias.traslados.tienenCastigos(pedidos)) throw new RegularizacionConCastigo();
    const fin = await this.dependencias.traslados.finDelUltimoTramo(pedidos);
    const entrada = fin !== null && fin > documento.fechaEmision ? fin : documento.fechaEmision;
    return { cargos, vencimiento: vencimientoMasAntiguo(cargos), entrada };
  }

  async trasladar({ cargos }: CargosPorTrasladar, factura: DocumentoPorCobrar): Promise<void> {
    const cargoIds = cargos.map(({ id }) => id);
    await this.auditarLosCargos(cargos);
    await this.auditarLosAjustes(cargoIds);
    await this.dependencias.traslados.trasladar({
      cargoIds,
      destinoId: factura.id,
      sustituidoEl: diaDeEntrada(factura),
    });
  }

  private async auditarLosCargos(cargos: readonly DocumentoPorCobrar[]): Promise<void> {
    for (const cargo of cargos) {
      await this.dependencias.auditoria.registrar({
        recurso: 'cuentas-por-cobrar.documentos',
        registroId: cargo.id,
        accion: 'corregir',
        anterior: datosDeDocumentoDto(cargo),
        motivo: 'Regularizado con una factura',
      });
    }
  }

  private async auditarLosAjustes(cargoIds: readonly string[]): Promise<void> {
    const { traslados, auditoria } = this.dependencias;
    for (const ajuste of await traslados.ajustesVigentes(cargoIds)) {
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.ajustes',
        registroId: ajuste.id,
        accion: 'corregir',
        anterior: ajuste,
        motivo: MOTIVO_DEL_TRASLADO_DE_AJUSTE,
      });
    }
  }
}
