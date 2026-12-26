import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { AvisoDeVariacionEnEspera } from '../aplicacion/casos-uso/cierre/variacion-en-espera.js';

/** Lee si la empresa quiere el aviso de la variación con hechos en espera (nace encendido). */
export class AvisoDeVariacionEnConfiguracion implements AvisoDeVariacionEnEspera {
  activo({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('contabilidad.cierre.avisar_variacion_en_espera', {
      cuentaId,
      empresaId,
    });
  }
}
