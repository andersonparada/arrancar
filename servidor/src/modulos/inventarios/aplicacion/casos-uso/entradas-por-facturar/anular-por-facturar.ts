import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrigenDeOrdenDeInventarios } from '../../../../core/contratos/inventarios.contratos.js';
import { EntradaConBajas, EntradaLigada } from '../../../dominio/errores-de-ligas.js';
import { EntradaConDevoluciones } from '../../../dominio/errores-de-por-facturar.js';
import { RecepcionConDocumentosPosteriores } from '../../../dominio/errores-de-recepcion.js';
import type { DependenciasDeLigas } from '../ligas/dependencias.js';
import type { DependenciasDeRecepciones } from '../recepciones/dependencias-de-recepciones.js';
import type { DocumentoDto, VistaDelKardex } from '../../dto/documento.dto.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import { AnularDocumento, motivoValido } from '../movimientos/anular-documento.js';
import type { DependenciasDeEntradasPorFacturar } from './dependencias.js';

type DependenciasDeAnular = DependenciasDeEntradasPorFacturar &
  Pick<DependenciasDeLigas, 'ligas' | 'bajas'> &
  Pick<DependenciasDeRecepciones, 'recepciones'>;

export interface AnulacionPorOrden {
  origen: OrigenDeOrdenDeInventarios;
  motivo: string;
}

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
    private readonly dependencias: DependenciasDeAnular,
    private readonly clase: 'entrada_por_facturar' | 'devolucion_por_facturar',
  ) {
    this.anulador = new AnularDocumento(dependencias, clase, async ({ id }) => {
      if (clase === 'entrada_por_facturar') await this.exigirSinNadaEncima(id);
    });
  }

  /**
   * Anula la entrada que ordenó otro módulo, dentro de su transacción y con las mismas revisiones.
   * @throws RecursoNoEncontrado y lo de `ejecutar`.
   */
  async ejecutarPorOrden(operador: Operador, pedido: AnulacionPorOrden): Promise<string> {
    const { unidadDeTrabajo, publicadorEventos, documentos } = this.dependencias;
    const motivo = motivoValido(pedido.motivo);
    const { modulo, documentoId: origenId } = pedido.origen;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await documentos.buscarPorOrigen({ clase: this.clase, modulo, documentoId: origenId });
      if (!documento) throw new RecursoNoEncontrado('La entrada');
      await this.dependencias.entradas.bloquear(documento.id);
      const anulacion = { documentoId: documento.id, motivo, moduloDelOrigen: modulo };
      await publicadorEventos.publicar(await this.anulador.anularEnLaTransaccion(operador, anulacion));
      return documento.id;
    });
  }

  /** Ni devoluciones, ni factura ligada, ni bajas, ni un flete repartido sobre ella. */
  private async exigirSinNadaEncima(entradaId: string): Promise<void> {
    const { entradas, ligas, bajas, recepciones } = this.dependencias;
    if (await entradas.tieneDevoluciones(entradaId)) throw new EntradaConDevoluciones();
    if (await ligas.tieneLigas(entradaId)) throw new EntradaLigada();
    if (await bajas.tieneBajas(entradaId)) throw new EntradaConBajas();
    const numeros = await recepciones.documentosQueDependenDe(entradaId);
    if (numeros.length > 0) throw new RecepcionConDocumentosPosteriores(numeros);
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
