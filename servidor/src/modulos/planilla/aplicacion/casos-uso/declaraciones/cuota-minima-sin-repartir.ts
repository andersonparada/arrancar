import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { alcanceRestringido } from './alcance-de-declaraciones.js';
import type { DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';

/**
 * La cuota mínima del IGSS que se asentó como mano de obra de producción y todavía no se reparte entre las siembras. Quien
 * no ve las cifras de la declaración recibe cero.
 */
export class ConsultarCuotaMinimaSinRepartir {
  constructor(
    private readonly dependencias: Pick<DependenciasDeDeclaraciones, 'unidadDeTrabajo' | 'consultas' | 'politicas'>,
  ) {}

  ejecutar(operador: Operador, datos: { desde: string; hasta: string }): Promise<{ montoCentavos: number }> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (await alcanceRestringido(this.dependencias, operador)) return { montoCentavos: 0 };
      return { montoCentavos: await consultas.ajusteDeProduccionEntre(datos.desde, datos.hasta) };
    });
  }
}
