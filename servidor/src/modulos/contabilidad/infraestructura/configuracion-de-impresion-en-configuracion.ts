import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeImpresionDeEstados } from '../aplicacion/puertos/puertos-de-impresion.js';

export class ConfiguracionDeImpresionEnConfiguracion implements ConfiguracionDeImpresionDeEstados {
  omitirRubrosEnCero({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('contabilidad.impresion.omitir_rubros_en_cero', {
      cuentaId,
      empresaId,
    });
  }
}
