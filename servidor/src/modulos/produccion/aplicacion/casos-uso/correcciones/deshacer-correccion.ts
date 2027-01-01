import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosVisibles } from '../../../dominio/correccion.js';
import { CorreccionDePesoAnulada } from '../../../dominio/eventos.js';
import { RECURSO_DE_CORRECCIONES, type DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';

/** Lo que el lote hace con sus correcciones al anularse, dentro de su unidad de trabajo. */
export class DeshacedorDeCorrecciones {
  constructor(private readonly dependencias: DependenciasDeCorrecciones) {}

  /** Revierte el documento de una corrección aprobada. */
  async deshacer(operador: Operador, correccionId: string, motivo: string): Promise<void> {
    const { correcciones, inventario, publicadorDeEventos } = this.dependencias;
    const anterior = (await correcciones.buscar(correccionId))!;
    const origen = { modulo: 'produccion', documentoId: correccionId };
    await inventario.anularDocumento(operador, { origen, clase: 'correccion_de_produccion', motivo });
    await this.anular(operador, correccionId, motivo);
    await publicadorDeEventos.publicar([
      new CorreccionDePesoAnulada({
        ...{ empresaId: operador.empresaId, correccionId, ordenId: anterior.ordenId },
        fecha: anterior.fechaDeAplicacion!,
      }),
    ]);
  }

  /** La pendiente del lote que se anula ya no se puede aprobar. */
  async retirarPendiente(operador: Operador, ordenId: string, motivo: string): Promise<void> {
    const pendiente = await this.dependencias.correcciones.pendienteDelLote(ordenId);
    if (pendiente) await this.anular(operador, pendiente.id, motivo);
  }

  private async anular(operador: Operador, correccionId: string, motivo: string): Promise<void> {
    const { correcciones, auditoria, reloj } = this.dependencias;
    const anterior = await correcciones.buscar(correccionId);
    const resolucion = { usuarioId: operador.usuarioId, motivo, fecha: await reloj.hoy(operador) };
    await correcciones.anular(correccionId, resolucion);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_CORRECCIONES, registroId: correccionId, accion: 'anular' as const },
      // Como al aprobar: la auditoría no lleva los avisos que hablan de otras bodegas.
      ...{ anterior: { ...anterior!, avisos: avisosVisibles(anterior!.avisos ?? [], false) }, motivo },
    });
  }
}
