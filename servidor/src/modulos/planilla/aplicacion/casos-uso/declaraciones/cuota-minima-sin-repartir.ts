import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { alcanceRestringido } from './alcance-de-declaraciones.js';
import type { DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';

/** Quién puede leer los montos de Planilla cuando pregunta otro módulo, sin solicitud a mano. */
export interface QuienVeLosMontos {
  puedeVer(operador: Operador): Promise<boolean>;
}

type Dependencias = Pick<DependenciasDeDeclaraciones, 'unidadDeTrabajo' | 'consultas' | 'politicas'> & {
  montos: QuienVeLosMontos;
};

/**
 * La cuota mínima del IGSS que se asentó como mano de obra de producción y todavía no se reparte entre las siembras. Quien
 * no ve las cifras de la declaración recibe cero; quien no puede ver los montos de Planilla solo sabe que falta repartirla
 * (`null`): con una sola persona bajo la base, el ajuste deja deducir su salario.
 */
export class ConsultarCuotaMinimaSinRepartir {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, datos: { desde: string; hasta: string }): Promise<{ montoCentavos: number | null }> {
    const { unidadDeTrabajo, consultas, montos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (await alcanceRestringido(this.dependencias, operador)) return { montoCentavos: 0 };
      const montoCentavos = await consultas.ajusteDeProduccionEntre(datos.desde, datos.hasta);
      if (montoCentavos === 0 || (await montos.puedeVer(operador))) return { montoCentavos };
      return { montoCentavos: null };
    });
  }
}
