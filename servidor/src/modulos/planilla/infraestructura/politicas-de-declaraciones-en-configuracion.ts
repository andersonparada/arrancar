import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticasDeDeclaraciones } from '../aplicacion/puertos/puertos-de-declaraciones.js';

/** Lee de la configuración desde qué día se avisan la declaración del IGSS y el ISR retenido pendientes. */
export class PoliticasDeDeclaracionesEnConfiguracion implements PoliticasDeDeclaraciones {
  diaDeAvisoDelIgss({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('planilla.igss.dia_de_aviso', { cuentaId, empresaId });
  }

  diaDeAvisoDelIsr({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('planilla.isr.dia_de_aviso', { cuentaId, empresaId });
  }
}
