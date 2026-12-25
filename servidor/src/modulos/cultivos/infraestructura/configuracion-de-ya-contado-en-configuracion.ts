import { configuracion } from '../../core/configuracion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ConfiguracionDeYaContado } from '../aplicacion/puertos/compras-ya-contadas.js';
import type { ModoAlPasarDelSaldo } from '../dominio/reglas-de-ya-contado.js';

/** Lee de la configuración por niveles lo que la empresa eligió para «ya está contado». */
export class ConfiguracionDeYaContadoEnConfiguracion implements ConfiguracionDeYaContado {
  alPasarDelSaldo({ cuentaId, empresaId }: Operador): Promise<ModoAlPasarDelSaldo> {
    return configuracion.lector.obtener<ModoAlPasarDelSaldo>('cultivos.asignaciones.ya_contado_mayor_que_el_saldo', {
      cuentaId,
      empresaId,
    });
  }

  meses({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('cultivos.asignaciones.meses_para_ya_contado', {
      cuentaId,
      empresaId,
    });
  }
}
