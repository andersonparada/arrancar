import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ModoAlReabrirActivosFijos } from '../aplicacion/puertos/reapertura-de-activos-fijos.js';
import type { ModoAlReabrir } from '../dominio/reglas-de-reapertura.js';

/** Lee `cultivos.depreciacion.al_reabrir_activos_fijos` (empresa, cuenta, instalación o el predeterminado). */
export class ModoAlReabrirEnConfiguracion implements ModoAlReabrirActivosFijos {
  paraEmpresa({ cuentaId, empresaId }: Operador): Promise<ModoAlReabrir> {
    return configuracion.lector.obtener<ModoAlReabrir>('cultivos.depreciacion.al_reabrir_activos_fijos', {
      cuentaId,
      empresaId,
    });
  }
}
