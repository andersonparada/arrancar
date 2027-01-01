import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenNoEditable } from '../../../dominio/errores.js';
import { exigirMotivo } from '../../../dominio/reglas-de-la-orden.js';
import type { RecepcionDto } from '../../dto/recepcion.dto.js';
import { ordenBloqueada } from '../ordenes/dependencias.js';
import { RECURSO_DE_RECEPCIONES, type DependenciasDeRecepciones } from './dependencias.js';

export class AnularRecepcion {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  /**
   * Deshace un recibo mal anotado; si algo entró a bodega, también su entrada (que no se anula con devoluciones,
   * factura ligada ni salidas que la dejen en negativo).
   * @throws RecursoNoEncontrado, OrdenNoEditable y lo de Inventarios.
   */
  ejecutar(operador: Operador, pedido: { recepcionId: string; motivo: string }): Promise<RecepcionDto> {
    const { unidadDeTrabajo, recepciones, bodega, auditoria, ahora } = this.dependencias;
    const { recepcionId } = pedido;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { motivo } = exigirMotivo({ usuarioId: operador.usuarioId, en: ahora(), motivo: pedido.motivo });
      const anterior = await this.vigente(recepcionId);
      // Primero las facturas ligadas a la orden: su candado va antes que los de la bodega y la orden.
      const seguirIgual = await this.dependencias.loFacturado.tomar(operador, anterior.ordenId);
      if (anterior.documentoDeInventarioId) await bodega.anularEntrada(operador, { recepcionId, motivo });
      await this.avisarALaOrden(anterior.ordenId);
      await seguirIgual();
      await this.vigente(recepcionId);
      await recepciones.anular(recepcionId, { usuarioId: operador.usuarioId, en: ahora(), motivo });
      const registro = { recurso: RECURSO_DE_RECEPCIONES, registroId: recepcionId, accion: 'anular' as const };
      await auditoria.registrar({ ...registro, anterior, motivo });
      return this.leida(recepcionId);
    });
  }

  private async leida(recepcionId: string): Promise<RecepcionDto> {
    const recepcion = await this.dependencias.consultasDeRecepciones.obtener(recepcionId);
    if (!recepcion) throw new RecursoNoEncontrado('El recibo');
    return recepcion;
  }

  private async vigente(recepcionId: string): Promise<RecepcionDto> {
    const recepcion = await this.leida(recepcionId);
    if (recepcion.estado !== 'vigente') throw new OrdenNoEditable('Ese recibo ya está anulado.');
    return recepcion;
  }

  /** Con candado; si la orden sigue abierta, quien la tenga a la vista debe volver a leerla. */
  private async avisarALaOrden(ordenId: string): Promise<void> {
    const orden = await ordenBloqueada(this.dependencias, ordenId);
    if (orden.instantanea().estado !== 'vigente') return;
    orden.anotarMovimiento();
    await this.dependencias.repositorio.guardar(orden);
  }
}
