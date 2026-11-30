import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDeLimitesAnuales } from '../aplicacion/puertos/puertos-del-libro.js';

/** Los límites anuales del pequeño contribuyente, en quetzales por año; los fija soporte (nivel instalación). */
export class LimitesAnualesEnConfiguracion implements LectorDeLimitesAnuales {
  porAnio({ cuentaId, empresaId }: Operador): Promise<Readonly<Record<string, number>>> {
    return configuracion.lector.obtener<Record<string, number>>(
      'libro-de-ventas.pequeno_contribuyente.limites_anuales',
      { cuentaId, empresaId },
    );
  }
}
