import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { VariedadEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { variedadExistente, type DependenciasDeVariedades } from './dependencias-de-variedades.js';

interface VariedadAEliminar {
  cultivoId: string;
  variedadId: string;
}

export class EliminarVariedad {
  constructor(private readonly dependencias: DependenciasDeVariedades) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe, no es de la empresa o no es de ese cultivo.
   * @throws VariedadEnUso si otros registros la usan: se inactiva en vez de eliminarse.
   */
  ejecutar(operador: Operador, { cultivoId, variedadId }: VariedadAEliminar): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const variedad = await variedadExistente(repositorio, { cultivoId, variedadId });
      if (await repositorio.enUso(variedad.id)) throw new VariedadEnUso();
      const anterior = await consultas.obtener(cultivoId, variedadId);
      await repositorio.eliminar(variedad.id);
      await auditoria.registrar({
        recurso: 'cultivos.variedades',
        registroId: variedadId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
