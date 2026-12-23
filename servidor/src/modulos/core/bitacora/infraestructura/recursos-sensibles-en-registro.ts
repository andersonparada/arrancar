import { obtenerRegistroModulos } from '../../modulos-sistema/registro-global.js';
import type { RecursosSensibles } from '../aplicacion/puertos/recursos-sensibles.js';

/** Lee el registro al consultar: los módulos se registran después de armar las rutas. */
export class RecursosSensiblesEnRegistro implements RecursosSensibles {
  permisoDe(recurso: string): string | undefined {
    return obtenerRegistroModulos().permisoDelRecursoSensible(recurso);
  }

  ocultaExistencia(recurso: string): boolean {
    return obtenerRegistroModulos().ocultaLaExistenciaDelRecurso(recurso);
  }

  exigeVerTodo(recurso: string): boolean {
    return obtenerRegistroModulos().recursoExigeVerTodo(recurso);
  }
}
