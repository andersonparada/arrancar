import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeIntereses } from '../aplicacion/puertos/puertos-de-intereses.js';
import type { TasaDeReferencia } from '../dominio/intereses/tasa.js';

const P = 'cuentas-por-cobrar.intereses';

/** La tasa de referencia (de la instalación) y los días de gracia (de la empresa). */
export class InteresesEnConfiguracion implements ConfiguracionDeIntereses {
  async referencia(contexto: ContextoEmpresa): Promise<TasaDeReferencia | null> {
    const promedio = await this.leer<number | null>('promedio_de_referencia', contexto);
    const fuente = await this.leer<string | null>('fuente_de_referencia', contexto);
    const fecha = await this.leer<string | null>('fecha_de_referencia', contexto);
    if (!promedio || !fuente || !fecha) return null;
    return { promedio, fuente, fecha, factor: await this.leer<number>('factor_de_tope', contexto) };
  }

  diasDeGracia(contexto: ContextoEmpresa): Promise<number> {
    return this.leer<number>('dias_de_gracia', contexto);
  }

  private leer<Valor>(nombre: string, { cuentaId, empresaId }: ContextoEmpresa): Promise<Valor> {
    return configuracion.lector.obtener<Valor>(`${P}.${nombre}`, { cuentaId, empresaId });
  }
}
