import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type {
  DeclaracionesConAlcanceParcial,
  MesDeRetencionDelIsr,
  PagoDelIsrAntesDelCierre,
  PoliticasDeDeclaraciones,
} from '../aplicacion/puertos/puertos-de-declaraciones.js';
import type { BaseMinimaPorPeriodo } from '../dominio/declaraciones/datos-de-la-cuota-minima.js';

/** Lee de la configuración lo que la declaración del IGSS y el ISR retenido dejan a criterio de la empresa. */
export class PoliticasDeDeclaracionesEnConfiguracion implements PoliticasDeDeclaraciones {
  diaDeAvisoDelIgss({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('planilla.igss.dia_de_aviso', { cuentaId, empresaId });
  }

  baseMinimaPorPeriodo({ cuentaId, empresaId }: Operador): Promise<BaseMinimaPorPeriodo> {
    return configuracion.lector.obtener<BaseMinimaPorPeriodo>('planilla.igss.base_minima_por_periodo', {
      cuentaId,
      empresaId,
    });
  }

  async toleranciaDeRedondeo({ cuentaId, empresaId }: Operador): Promise<number> {
    const clave = 'planilla.igss.tolerancia_de_redondeo';
    const quetzales = await configuracion.lector.obtener<number>(clave, { cuentaId, empresaId });
    return aCentavos(quetzales.toFixed(2));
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
