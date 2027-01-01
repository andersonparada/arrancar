import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ClaseAnulablePorOrigen } from '../../../../core/contratos/inventarios.contratos.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { SalidaConDevoluciones } from '../../../dominio/errores-de-venta.js';
import { AnularDocumento, motivoValido, type GuardiaDeAnulacion } from '../movimientos/anular-documento.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

type Orden = OrdenesEntreModulos['inventarios.anular_documento_de_origen'];

/** La salida de una venta con devoluciones vigentes no se anula: primero se anulan ellas. */
export const sinDevoluciones =
  ({ ventas }: DependenciasDeVentas): GuardiaDeAnulacion =>
  async (documento) => {
    const numeros = await ventas.devolucionesVigentesDe(documento.id);
    if (numeros.length > 0) throw new SalidaConDevoluciones(numeros);
  };

/**
 * La orden `inventarios.anular_documento_de_origen` (A-14, S-21): el documento que ordenó otro módulo solo se anula por
 * la orden de ese módulo, esté encendido o apagado; la ruta de Inventarios lo rechaza (`documento_de_otro_modulo`). La
 * regla vive aquí, en el dueño del dato, y no en un aviso que un módulo apagado nunca recibiría.
 */
export class AnularDocumentoDeOrigen {
  private readonly anuladores: Record<ClaseAnulablePorOrigen, AnularDocumento>;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    this.anuladores = {
      salida_por_consumo: new AnularDocumento(dependencias, 'salida_por_consumo'),
      salida_por_venta: new AnularDocumento(dependencias, 'salida_por_venta', sinDevoluciones(dependencias)),
      devolucion_de_venta: new AnularDocumento(dependencias, 'devolucion_de_venta'),
      salida_a_produccion: new AnularDocumento(dependencias, 'salida_a_produccion'),
      entrada_de_produccion: new AnularDocumento(dependencias, 'entrada_de_produccion'),
      correccion_de_produccion: new AnularDocumento(dependencias, 'correccion_de_produccion'),
      costo_adicional: new AnularDocumento(dependencias, 'costo_adicional'),
      rebaja_de_costo: new AnularDocumento(dependencias, 'rebaja_de_costo'),
    };
  }

  /**
   * Anula con el motivo del origen, en la transacción de quien lo pide, y publica `documento_anulado` (y
   * `costo_recalculado` si cambió el costo de salidas posteriores).
   * @throws RecursoNoEncontrado si ese origen no tiene un documento vigente de esa clase o no se ve su bodega.
   * @throws SalidaConDevoluciones, MesCerrado, ExistenciaNegativa, BodegaEnConteo, DocumentoInvalido (motivo).
   */
  async ejecutar(operador: Operador, orden: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, publicadorEventos, documentos } = this.dependencias;
    const motivo = motivoValido(orden.motivo);
    const documentoId = await unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await documentos.buscarPorOrigen({ clase: orden.clase, ...orden.origen });
      if (!documento) throw new RecursoNoEncontrado('El documento de origen');
      const eventos = await this.anuladores[orden.clase].anularEnLaTransaccion(operador, {
        documentoId: documento.id,
        motivo,
        moduloDelOrigen: orden.origen.modulo,
      });
      await publicadorEventos.publicar(eventos);
      return documento.id;
    });
    return { documentoId };
  }
}
