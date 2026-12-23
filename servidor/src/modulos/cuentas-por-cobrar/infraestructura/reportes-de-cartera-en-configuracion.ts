import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeReportesDeCartera } from '../aplicacion/puertos/puertos-de-reportes-de-cartera.js';

type Empresa = { cuentaId: string; empresaId: string };

/** Los tramos de antigüedad y el aviso de prescripción, de la configuración (empresa, instalación, predeterminado). */
export class ReportesDeCarteraEnConfiguracion implements ConfiguracionDeReportesDeCartera {
  tramosDeAntiguedad({ cuentaId, empresaId }: Empresa): Promise<number[]> {
    return configuracion.lector.obtener<number[]>('cuentas-por-cobrar.antiguedad.tramos', { cuentaId, empresaId });
  }

  aniosDeAvisoDePrescripcion({ cuentaId, empresaId }: Empresa): Promise<number> {
    return configuracion.lector.obtener<number>('cuentas-por-cobrar.prescripcion.anios_de_aviso', {
      cuentaId,
      empresaId,
    });
  }
}
