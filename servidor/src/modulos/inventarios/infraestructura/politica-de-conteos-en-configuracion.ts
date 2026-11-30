import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDePoliticaDeConteos } from '../aplicacion/puertos/entorno-de-conteos.js';

/** Lee `inventarios.conteos.bloquear_bodega` de la configuración (empresa, cuenta, instalación o el predeterminado). */
export class PoliticaDeConteosEnConfiguracion implements LectorDePoliticaDeConteos {
  bloquearLaBodega({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('inventarios.conteos.bloquear_bodega', { cuentaId, empresaId });
  }
}
