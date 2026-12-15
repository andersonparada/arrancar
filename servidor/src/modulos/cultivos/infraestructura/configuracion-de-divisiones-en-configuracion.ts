import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeDivisiones } from '../aplicacion/puertos/divisiones.js';
import type { PoliticaDeCostoTardio } from '../dominio/division-de-ciclo.js';

/** Lee de la configuración por niveles cómo se trata el costo tardío de una división nueva. */
export class ConfiguracionDeDivisionesEnConfiguracion implements ConfiguracionDeDivisiones {
  politicaDeCostoTardio({ cuentaId, empresaId }: Operador): Promise<PoliticaDeCostoTardio> {
    return configuracion.lector.obtener<PoliticaDeCostoTardio>('cultivos.divisiones.costo_anterior_a_la_division', {
      cuentaId,
      empresaId,
    });
  }
}
