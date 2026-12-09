import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDeTrabajadores } from '../aplicacion/puertos/puertos-de-la-ficha.js';

/** Lee `planilla.trabajadores.permitir_sin_igss` de la configuración (empresa, instalación o el predeterminado). */
export class PoliticaDeTrabajadoresEnConfiguracion implements PoliticaDeTrabajadores {
  permitirSinIgss({ cuentaId, empresaId }: ContextoEmpresa): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('planilla.trabajadores.permitir_sin_igss', { cuentaId, empresaId });
  }
}
