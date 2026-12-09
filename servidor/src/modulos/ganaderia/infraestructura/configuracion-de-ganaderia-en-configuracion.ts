import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeGanaderia } from '../aplicacion/puertos/configuracion-de-ganaderia.js';
import type { Especie } from '../dominio/especies.js';

/** Lee de la configuración por niveles (empresa, instalación) lo que Ganadería necesita. */
export class ConfiguracionDeGanaderiaEnConfiguracion implements ConfiguracionDeGanaderia {
  especiesHabilitadas({ cuentaId, empresaId }: Operador): Promise<Especie[]> {
    return configuracion.lector.obtener<Especie[]>('ganaderia.especies.habilitadas', { cuentaId, empresaId });
  }
}
