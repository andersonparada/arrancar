import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { noEstarAutorizado, noTenerPagosVigentes } from '../../../dominio/reglas-de-baja.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  documentos: Pick<RepositorioDeDocumentos, 'buscarPorDocumentoDeCompra'>;
}

/**
 * Responde al aviso `inventarios.liga_por_deshacer`: la mercadería no se desliga de un documento ya autorizado o con
 * pagos vigentes. Sin documento aquí, o anulado, no estorba.
 */
export class RevisarDesligue {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws DocumentoConPagos, DocumentoAutorizado. */
  async ejecutar(operador: Operador, { documentoDeCompraId }: { documentoDeCompraId: string }): Promise<void> {
    const { unidadDeTrabajo, documentos } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await documentos.buscarPorDocumentoDeCompra(documentoDeCompraId, true);
      if (!guardado || guardado.documento.estado === 'anulado') return;
      await noTenerPagosVigentes(guardado);
      await noEstarAutorizado(guardado);
    });
  }
}
