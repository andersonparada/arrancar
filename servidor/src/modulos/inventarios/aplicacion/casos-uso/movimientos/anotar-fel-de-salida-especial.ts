import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DocumentoYaAnulado } from '../../../dominio/errores-de-kardex.js';
import { felValida } from '../../../dominio/salida-especial.js';
import type { DocumentoDto, SolicitudDeFel, VistaDelKardex } from '../../dto/documento.dto.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';

const SIN_FEL = { serieFel: null, numeroFel: null, autorizacionFel: null };

/** Anota (o corrige) la factura que la empresa emitió afuera por una salida especial (INV-P7 a). */
export class AnotarFelDeSalidaEspecial {
  constructor(private readonly dependencias: DependenciasDelKardex) {}

  /**
   * Con número y autorización la anota; con todo vacío la quita. Deja la auditoría `corregir` con cómo estaba.
   * @throws RecursoNoEncontrado si no existe, no es una salida especial o el usuario no ve su bodega.
   * @throws DocumentoYaAnulado si está anulada; DocumentoInvalido si la FEL viene incompleta.
   */
  async ejecutar(
    operador: Operador,
    pedido: SolicitudDeFel & { documentoId: string },
    vista: VistaDelKardex,
  ): Promise<DocumentoDto> {
    const { unidadDeTrabajo, documentos, auditoria, consultas } = this.dependencias;
    const fel = felValida(pedido.serieFel, pedido.numeroFel, pedido.autorizacionFel);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await documentos.buscar(pedido.documentoId);
      if (documento?.clase !== 'salida_especial') throw new RecursoNoEncontrado('La salida especial');
      if (documento.estado === 'anulado') throw new DocumentoYaAnulado();
      const anterior = await consultas.documento(documento.id);
      await documentos.ponerFel(documento.id, fel ?? SIN_FEL);
      await auditoria.registrar({
        recurso: 'inventarios.salidas-especiales',
        registroId: documento.id,
        accion: 'corregir',
        anterior,
      });
      return documentoSegunLaVista(await consultas.documento(documento.id), vista);
    });
  }
}
