import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { datosDeDocumentoDto } from '../../dto/documento-por-cobrar.dto.js';
import type { RepositorioDeDocumentos, TrasladosDeDeuda } from '../../puertos/puertos-de-documentos.js';

const MOTIVO = 'Se anuló la factura que lo cubría';

/**
 * Al anular la factura de unas ventas ya anotadas, los comprobantes vuelven a deber lo que debían, con su rastro en la
 * auditoría. Lo registrado sobre la factura misma no se toca: la anulación lo rechaza después.
 */
export class DeshacerElTraslado {
  constructor(
    private readonly dependencias: {
      documentos: RepositorioDeDocumentos;
      traslados: TrasladosDeDeuda;
      auditoria: Auditoria;
      reloj: Reloj;
    },
  ) {}

  async ejecutar(operador: Operador, factura: DocumentoPorCobrar): Promise<void> {
    const { traslados, reloj } = this.dependencias;
    const ids = await traslados.sustituidosPor(factura.id);
    if (ids.length === 0) return;
    await this.auditar(ids, factura.id);
    await traslados.deshacer({ facturaId: factura.id, hasta: await reloj.hoy(operador) });
  }

  private async auditar(comprobantes: readonly string[], facturaId: string): Promise<void> {
    const { documentos, traslados, auditoria } = this.dependencias;
    for (const documento of await documentos.buscarVarios(comprobantes)) {
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.documentos',
        registroId: documento.id,
        accion: 'corregir',
        anterior: datosDeDocumentoDto(documento),
        motivo: MOTIVO,
      });
    }
    for (const ajuste of await traslados.ajustesHeredados(facturaId)) {
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.ajustes',
        registroId: ajuste.id,
        accion: 'anular',
        anterior: ajuste,
        motivo: MOTIVO,
      });
    }
  }
}
