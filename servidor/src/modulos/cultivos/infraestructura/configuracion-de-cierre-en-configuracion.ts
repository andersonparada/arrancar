import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeCierre } from '../aplicacion/puertos/cierres.js';

/** Lee de la configuración por niveles lo que la empresa fijó para el cierre de sus ciclos (`cultivos.cierre.*`). */
export class ConfiguracionDeCierreEnConfiguracion implements ConfiguracionDeCierre {
  avisarSubproductoPendiente(operador: { cuentaId: string; empresaId: string }): Promise<boolean> {
    const { cuentaId, empresaId } = operador;
    return configuracion.lector.obtener<boolean>('cultivos.cierre.avisar_subproducto_pendiente', {
      cuentaId,
      empresaId,
    });
  }

  fechaSugerida(operador: { cuentaId: string; empresaId: string }): Promise<'ultimo_movimiento' | 'hoy'> {
    const { cuentaId, empresaId } = operador;
    return configuracion.lector.obtener<'ultimo_movimiento' | 'hoy'>('cultivos.cierre.fecha_sugerida', {
      cuentaId,
      empresaId,
    });
  }
}
