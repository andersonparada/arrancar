import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type {
  DeclaracionesConAlcanceParcial,
  MesDeRetencionDelIsr,
  PagoDelIsrAntesDelCierre,
  PoliticasDeDeclaraciones,
} from '../aplicacion/puertos/puertos-de-declaraciones.js';

/** Lee de la configuración lo que la declaración del IGSS y el ISR retenido dejan a criterio de la empresa. */
export class PoliticasDeDeclaracionesEnConfiguracion implements PoliticasDeDeclaraciones {
  diaDeAvisoDelIgss({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('planilla.igss.dia_de_aviso', { cuentaId, empresaId });
  }

  diaDeAvisoDelIsr({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('planilla.isr.dia_de_aviso', { cuentaId, empresaId });
  }

  mesDeRetencionDelIsr({ cuentaId, empresaId }: Operador): Promise<MesDeRetencionDelIsr> {
    return configuracion.lector.obtener<MesDeRetencionDelIsr>('planilla.isr.mes_de_retencion', { cuentaId, empresaId });
  }

  pagoDelIsrAntesDelCierre({ cuentaId, empresaId }: Operador): Promise<PagoDelIsrAntesDelCierre> {
    return configuracion.lector.obtener<PagoDelIsrAntesDelCierre>('planilla.isr.pago_antes_del_cierre', {
      cuentaId,
      empresaId,
    });
  }

  conAlcanceParcial({ cuentaId, empresaId }: Operador): Promise<DeclaracionesConAlcanceParcial> {
    return configuracion.lector.obtener<DeclaracionesConAlcanceParcial>('planilla.declaraciones.con_alcance_parcial', {
      cuentaId,
      empresaId,
    });
  }
}
