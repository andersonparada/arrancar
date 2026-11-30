import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';

/** El título que la empresa le da a la responsiva (`activos-fijos.documentos.nombre_de_responsiva`). */
export interface LectorDeNombreDeResponsiva {
  paraEmpresa(contexto: ContextoEmpresa): Promise<string>;
}
