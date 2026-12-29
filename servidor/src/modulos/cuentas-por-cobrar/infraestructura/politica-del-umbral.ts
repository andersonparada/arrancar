import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDelUmbral } from '../aplicacion/puertos/puertos-de-compensaciones.js';

/** Avisar o bloquear, según la configuración de la empresa o de la instalación. */
export class PoliticaDelUmbralEnConfiguracion implements PoliticaDelUmbral {
  alLlegar({ cuentaId, empresaId }: Operador): Promise<'avisar' | 'bloquear'> {
    return configuracion.lector.obtener('cuentas-por-cobrar.compensaciones.al_llegar_al_umbral', {
      cuentaId,
      empresaId,
    });
  }
}
