import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDeMesesDeBodega } from '../aplicacion/puertos/lector-de-meses-de-bodega.js';

/** Los meses de aviso de la bodega de activos, de la configuración (por omisión, 6). */
export class MesesDeBodegaEnConfiguracion implements LectorDeMesesDeBodega {
  paraEmpresa({ cuentaId, empresaId }: ContextoEmpresa): Promise<number> {
    return configuracion.lector.obtener<number>('activos-fijos.bodega.meses_de_aviso', { cuentaId, empresaId });
  }
}
