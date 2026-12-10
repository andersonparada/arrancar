import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { pesajeDeLoteExistente, type DependenciasDePesajesDeLote } from './dependencias-de-pesajes.js';

export class EliminarPesajeDeLote {
  constructor(private readonly dependencias: DependenciasDePesajesDeLote) {}

  /**
   * Elimina el pesaje de un lote capturado por error; queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   */
  ejecutar(operador: Operador, pesajeId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pesaje = await pesajeDeLoteExistente(repositorio, pesajeId);
      const anterior = await consultas.obtener(pesajeId);
      await repositorio.eliminar(pesaje);
      const registro = { recurso: 'ganaderia.pesajes', registroId: pesajeId, accion: 'eliminar', anterior } as const;
      await auditoria.registrar(registro);
    });
  }
}
