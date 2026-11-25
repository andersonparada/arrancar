import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';

/** Los meses en la bodega de activos después de los cuales un bien se resalta (`activos-fijos.bodega.meses_de_aviso`). */
export interface LectorDeMesesDeBodega {
  paraEmpresa(contexto: ContextoEmpresa): Promise<number>;
}
