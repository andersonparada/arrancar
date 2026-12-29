import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { EntradaConDevoluciones } from '../../../dominio/errores-de-por-facturar.js';
import type { DocumentoDto, VistaDelKardex } from '../../dto/documento.dto.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import { AnularDocumento, motivoValido } from '../movimientos/anular-documento.js';
import type { DependenciasDeEntradasPorFacturar } from './dependencias.js';

export interface AnulacionPorFacturar {
  documentoId: string;
  motivo: string;
}

/**
 * Anula un «Me llegó» (sin devoluciones vigentes) o una devolución sin factura. Los dos toman primero la fila de la
 * entrada, así que no se cruzan entre sí ni con completar el precio.
 */
export class AnularPorFacturar {
  private readonly anulador: AnularDocumento;

  constructor(
    private readonly dependencias: DependenciasDeEntradasPorFacturar,
    private readonly clase: 'entrada_por_facturar' | 'devolucion_por_facturar',
  ) {
    this.anulador = new AnularDocumento(dependencias, clase, async ({ id }) => {
      if (clase === 'entrada_por_facturar' && (await dependencias.entradas.tieneDevoluciones(id)))
        throw new EntradaConDevoluciones();
    });
  }

  /** @throws EntradaConDevoluciones, RecursoNoEncontrado, DocumentoYaAnulado, MesCerrado, ExistenciaNegativa. */
  async ejecutar(operador: Operador, pedido: AnulacionPorFacturar, vista: VistaDelKardex): Promise<DocumentoDto> {
    const { unidadDeTrabajo, publicadorEventos, consultas } = this.dependencias;
    const motivo = motivoValido(pedido.motivo);
    const { documentoId } = pedido;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      await this.dependencias.entradas.bloquear(await this.entradaDe(documentoId));
      await publicadorEventos.publicar(await this.anulador.anularEnLaTransaccion(operador, { documentoId, motivo }));
      return consultas.documento(documentoId);
    });
    return documentoSegunLaVista(dto, vista);
  }

  private async entradaDe(documentoId: string): Promise<string> {
    const documento = await this.dependencias.documentos.buscar(documentoId);
    if (!documento || documento.clase !== this.clase) throw new RecursoNoEncontrado('El documento');
    return this.clase === 'entrada_por_facturar' ? documento.id : documento.documentoRelacionadoId!;
  }
}
