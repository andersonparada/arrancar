import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticasDeContabilizacion } from '../aplicacion/puertos/puertos-de-hechos.js';
import type { AjusteDeLoProducido, AjusteDeLoSalido, ComisionesConFactura } from '../dominio/hechos/plan-de-hecho.js';

/** Las decisiones de la empresa, leídas de la configuración por niveles. */
export class PoliticasDeContabilizacionEnConfiguracion implements PoliticasDeContabilizacion {
  comisionesConFactura({ cuentaId, empresaId }: Operador): Promise<ComisionesConFactura> {
    return configuracion.lector.obtener<ComisionesConFactura>('contabilidad.bancos.comisiones_con_factura', {
      cuentaId,
      empresaId,
    });
  }

  ajusteDeLoSalido({ cuentaId, empresaId }: Operador): Promise<AjusteDeLoSalido> {
    return configuracion.lector.obtener<AjusteDeLoSalido>('contabilidad.inventarios.ajuste_de_lo_salido', {
      cuentaId,
      empresaId,
    });
  }

  ajusteDeLoProducido({ cuentaId, empresaId }: Operador): Promise<AjusteDeLoProducido> {
    return configuracion.lector.obtener<AjusteDeLoProducido>('contabilidad.inventarios.ajuste_de_lo_producido', {
      cuentaId,
      empresaId,
    });
  }
}
