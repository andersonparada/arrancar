import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { BaseConfigurada, ConfiguracionDeReparto } from '../aplicacion/puertos/repartos.js';

/** Lee de la configuración por niveles la base con que la empresa reparte la bolsa (`cultivos.reparto.base`). */
export class ConfiguracionDeRepartoEnConfiguracion implements ConfiguracionDeReparto {
  base({ cuentaId, empresaId }: Operador): Promise<BaseConfigurada> {
    return configuracion.lector.obtener<BaseConfigurada>('cultivos.reparto.base', { cuentaId, empresaId });
  }
}
