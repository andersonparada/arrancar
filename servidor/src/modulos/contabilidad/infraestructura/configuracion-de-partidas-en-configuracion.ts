import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDePartidas } from '../aplicacion/puertos/puertos-de-partidas.js';

export const CLAVE_DE_APROBACION = 'contabilidad.partidas.requieren_aprobacion';

/** Lee las variables de las partidas con su valor para la empresa (empresa, cuenta, instalación o por omisión). */
export class ConfiguracionDePartidasEnConfiguracion implements ConfiguracionDePartidas {
  requiereAprobacion({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>(CLAVE_DE_APROBACION, { cuentaId, empresaId });
  }
}
