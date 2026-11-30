import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { InventarioDto } from '../../dto/inventario.dto.js';
import {
  exigirExistente,
  RECURSO_DE_INVENTARIOS,
  type DependenciasDeInventarios,
} from './dependencias-de-inventarios.js';

export class AnularInventario {
  constructor(private readonly dependencias: DependenciasDeInventarios) {}

  /**
   * Anula un inventario en curso con su motivo; queda en la auditoría con el conteo como estaba. Uno cerrado no se anula:
   * sus propuestas pueden tener bajas o traslados hechos.
   * @throws RecursoNoEncontrado si no existe.
   * @throws InventarioNoEnCurso si ya se cerró o se anuló.
   * @throws InventarioInvalido si falta el motivo.
   */
  ejecutar(operador: Operador, pedido: { inventarioId: string; motivo: string }): Promise<InventarioDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, pedido));
  }

  private async anular(operador: Operador, pedido: { inventarioId: string; motivo: string }): Promise<InventarioDto> {
    const { repositorio, consultas, auditoria } = this.dependencias;
    const inventario = exigirExistente(await repositorio.buscarBloqueando(pedido.inventarioId));
    inventario.exigirEnCurso();
    const anterior = await consultas.obtener(pedido.inventarioId);
    inventario.anular({ motivo: pedido.motivo, usuarioId: operador.usuarioId, ahora: new Date() });
    await repositorio.guardar(inventario);
    await auditoria.registrar({
      recurso: RECURSO_DE_INVENTARIOS,
      registroId: pedido.inventarioId,
      accion: 'anular',
      anterior,
      motivo: pedido.motivo,
    });
    return consultas.obtener(pedido.inventarioId);
  }
}
