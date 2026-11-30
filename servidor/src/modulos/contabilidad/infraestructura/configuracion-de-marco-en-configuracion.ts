import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeMarco } from '../aplicacion/puertos/puertos-de-marcos.js';
import type { Marco } from '../dominio/marcos/marco.js';

export const CLAVE_DEL_MARCO_POR_OMISION = 'contabilidad.marco_por_omision';

/** Lee el marco por omisión de la instalación. */
export class ConfiguracionDeMarcoEnConfiguracion implements ConfiguracionDeMarco {
  marcoPorOmision({ cuentaId, empresaId }: Operador): Promise<Marco> {
    return configuracion.lector.obtener<Marco>(CLAVE_DEL_MARCO_POR_OMISION, { cuentaId, empresaId });
  }
}
