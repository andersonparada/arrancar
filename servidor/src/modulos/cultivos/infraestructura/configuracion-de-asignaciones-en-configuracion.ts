import { configuracion } from '../../core/configuracion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ConfiguracionDeAsignaciones } from '../aplicacion/puertos/asignaciones.js';

/** Lee de la configuración por niveles lo que la empresa fijó para los avisos de sus asignaciones. */
export class ConfiguracionDeAsignacionesEnConfiguracion implements ConfiguracionDeAsignaciones {
  avisarOrigenAnteriorAlInicio({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('cultivos.asignaciones.avisar_origen_anterior_al_inicio', {
      cuentaId,
      empresaId,
    });
  }
}
