import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { CriterioDelMesDelIsr, PoliticaDelMesDelIsr } from '../aplicacion/puertos/puertos-de-reportes.js';

/** Lee de la configuración el mes en que se cuenta el ISR retenido (`planilla.isr.mes_de_retencion`). */
export class PoliticaDelMesDelIsrEnConfiguracion implements PoliticaDelMesDelIsr {
  criterio({ cuentaId, empresaId }: Operador): Promise<CriterioDelMesDelIsr> {
    return configuracion.lector.obtener<CriterioDelMesDelIsr>('planilla.isr.mes_de_retencion', { cuentaId, empresaId });
  }
}
