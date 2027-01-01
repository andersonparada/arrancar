import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDeLigas } from '../aplicacion/puertos/ligas-por-facturar.js';

export class PoliticaDeLigasEnConfiguracion implements PoliticaDeLigas {
  exigeOtraPersona({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('inventarios.entradas_por_facturar.liga_otra_persona', {
      cuentaId,
      empresaId,
    });
  }
}
