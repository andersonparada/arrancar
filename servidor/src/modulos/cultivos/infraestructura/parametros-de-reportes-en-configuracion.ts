import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ParametrosDeReportes } from '../aplicacion/puertos/reportes.js';

/** Lee de la configuración por niveles lo que los reportes usan (`cultivos.jornales.*` y `cultivos.cosechas.*`). */
export class ParametrosDeReportesEnConfiguracion implements ParametrosDeReportes {
  private leer<T>(clave: string, { cuentaId, empresaId }: Operador): Promise<T> {
    return configuracion.lector.obtener<T>(clave, { cuentaId, empresaId });
  }

  async cuotaParaEstimar(operador: Operador): Promise<string> {
    const factor = await this.leer<number>('cultivos.jornales.factor_de_cuotas_patronales', operador);
    if (factor > 0) return String(factor);
    return String(await this.leer<number>('cultivos.jornales.cuotas_de_referencia', operador));
  }

  async umbralDeSubproducto(operador: Operador): Promise<string> {
    return String(await this.leer<number>('cultivos.cosechas.umbral_subproducto_importante', operador));
  }
}
