import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDeDiasDeAviso } from '../aplicacion/reportes/dependencias-de-reportes.js';

/** Lee `inventarios.vencimientos.dias_de_aviso` de la configuración (empresa, cuenta, instalación o el predeterminado). */
export class DiasDeAvisoEnConfiguracion implements LectorDeDiasDeAviso {
  paraEmpresa({ cuentaId, empresaId }: ContextoEmpresa): Promise<number> {
    return configuracion.lector.obtener<number>('inventarios.vencimientos.dias_de_aviso', { cuentaId, empresaId });
  }
}
