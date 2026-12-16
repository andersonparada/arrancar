import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDeCifras } from '../aplicacion/lector-de-cifras.js';
import type { PoliticaDeProteccionDeMaternidad } from '../aplicacion/puertos/puertos-de-proteccion-de-maternidad.js';
import { ParametroSinVigencia } from '../dominio/errores.js';

/** Los meses de lactancia salen de la ley (`lactancia_meses`, con vigencia) y de lo que la empresa alargó, nunca de un número escrito aquí. */
export class PoliticaDeProteccionEnConfiguracion implements PoliticaDeProteccionDeMaternidad {
  constructor(private readonly cifras: Pick<LectorDeCifras, 'parametro'>) {}

  async mesesDeLactancia({ cuentaId, empresaId }: ContextoEmpresa, fecha: string): Promise<number | null> {
    const deLaEmpresa = await configuracion.lector.obtener<number>('planilla.lactancia.meses_propuestos', {
      cuentaId,
      empresaId,
    });
    try {
      const deLaLey = Number((await this.cifras.parametro('lactancia_meses', fecha)).valor);
      return Math.max(deLaLey, deLaEmpresa);
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }
}
