import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDeCifras } from '../aplicacion/lector-de-cifras.js';
import type { PoliticaDeProteccionDeMaternidad } from '../aplicacion/puertos/puertos-de-proteccion-de-maternidad.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { ReglasDeLactancia } from '../dominio/reglas-de-proteccion-de-maternidad.js';

/** Las cifras de la lactancia salen de la ley (`lactancia_meses` y `descanso_postnatal_dias`, con vigencia) y de lo que la empresa alargó, nunca de un número escrito aquí. */
export class PoliticaDeProteccionEnConfiguracion implements PoliticaDeProteccionDeMaternidad {
  constructor(private readonly cifras: Pick<LectorDeCifras, 'parametro'>) {}

  async reglasDeLactancia({ cuentaId, empresaId }: ContextoEmpresa, fecha: string): Promise<ReglasDeLactancia | null> {
    const deLaEmpresa = await configuracion.lector.obtener<number>('planilla.lactancia.meses_propuestos', {
      cuentaId,
      empresaId,
    });
    try {
      const mesesDeLaLey = Number((await this.cifras.parametro('lactancia_meses', fecha)).valor);
      const descansoPostnatalDias = Number((await this.cifras.parametro('descanso_postnatal_dias', fecha)).valor);
      return { descansoPostnatalDias, mesesDeLaLey, mesesPropuestos: Math.max(mesesDeLaLey, deLaEmpresa) };
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }
}
