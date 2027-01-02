import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import type {
  DocumentoDeVentaParaLigar,
  DocumentoLigadoDescrito,
  FiltroDeDocumentosParaLigar,
} from '../../core/contratos/documentos-para-ligar.contratos.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { SolicitudDeLigaDeVenta } from '../aplicacion/dto/venta.dto.js';
import type { ConfiguracionDeVentas } from '../aplicacion/puertos/configuracion-de-ventas.js';
import type { DocumentoDeVentaHallado, DocumentosDeVenta } from '../aplicacion/puertos/documentos-de-venta.js';
import type { ModuloDeDocumentoDeVenta } from '../dominio/tipos-de-salida.js';

/**
 * Le pide el documento de venta al módulo dueño por el mediador, dentro de la transacción de quien pregunta: el Libro de
 * ventas por su número de autorización FEL y Ventas y cobros por su número y su fecha. Con el módulo apagado, el
 * mediador lanza su error.
 */
export class DocumentosDeVentaEnMediador implements DocumentosDeVenta {
  async buscar(operador: Operador, solicitud: SolicitudDeLigaDeVenta): Promise<DocumentoDeVentaHallado | null> {
    if (solicitud.modulo === 'libro-de-ventas') {
      const documento = await mediador.enviar(operador, 'libro-de-ventas.buscar_autorizacion', {
        autorizacion: solicitud.referencia,
      });
      return documento ? { ...documento, facturaId: documento.documentoId, fecha: documento.fechaEmision } : null;
    }
    if (solicitud.fecha === null) return null;
    const venta = await mediador.enviar(operador, 'cuentas-por-cobrar.obtener_venta', {
      numero: solicitud.referencia,
      fecha: solicitud.fecha,
    });
    return venta ? { ...venta, documentoId: venta.ventaId } : null;
  }

  async describir(
    operador: Operador,
    modulo: ModuloDeDocumentoDeVenta,
    documentoId: string,
  ): Promise<DocumentoLigadoDescrito | null> {
    const orden =
      modulo === 'libro-de-ventas'
        ? 'libro-de-ventas.describir_factura_ligada'
        : 'cuentas-por-cobrar.describir_venta_ligada';
    try {
      return await mediador.enviar(operador, orden, { documentoId });
    } catch (error) {
      if (error instanceof ModuloNoDisponible) return null;
      throw error;
    }
  }

  paraLigar(
    operador: Operador,
    modulo: ModuloDeDocumentoDeVenta,
    filtro: FiltroDeDocumentosParaLigar,
  ): Promise<DocumentoDeVentaParaLigar[]> {
    const orden =
      modulo === 'libro-de-ventas'
        ? 'libro-de-ventas.listar_facturas_para_ligar'
        : 'cuentas-por-cobrar.listar_ventas_para_ligar';
    return mediador.enviar(operador, orden, filtro);
  }
}

/** Lee de la configuración por niveles (empresa, instalación) lo que las ventas de ganado necesitan. */
export class ConfiguracionDeVentasEnConfiguracion implements ConfiguracionDeVentas {
  diasParaLigarDocumento({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('ganaderia.ventas.dias_para_ligar_documento', { cuentaId, empresaId });
  }
}
