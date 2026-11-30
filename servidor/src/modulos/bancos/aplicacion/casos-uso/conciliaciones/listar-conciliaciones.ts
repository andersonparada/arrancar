import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { periodoSiguiente } from '../../../dominio/conciliacion.js';
import { TIPO_TARJETA } from '../../../dominio/datos-de-tarjeta.js';
import type { ListaDeConciliacionesDto } from '../../dto/conciliacion.dto.js';
import { conciliadoHastaDeLaTarjeta, periodoDeLaPrimera } from '../../periodo-de-la-primera-conciliacion.js';
import type { DependenciasDeConciliaciones } from './dependencias-de-conciliaciones.js';

type Dependencias = Pick<
  DependenciasDeConciliaciones,
  'unidadDeTrabajo' | 'consultas' | 'cargaInicial' | 'cortes' | 'consultasMovimientos'
>;

/**
 * Las conciliaciones de una cuenta, de la más reciente a la más antigua, y el periodo que toca conciliar: el mes
 * siguiente a la última o, sin ninguna, el de la fecha de inicio o el del primer movimiento. De una tarjeta, no el mes
 * sino el corte que toca conciliar.
 */
export class ListarConciliaciones {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, cuentaBancariaId: string): Promise<ListaDeConciliacionesDto> {
    const { unidadDeTrabajo, consultas, cortes, consultasMovimientos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conciliaciones = await consultas.listar(cuentaBancariaId);
      const ultima = conciliaciones[0];
      if ((await consultasMovimientos.perfilDe(cuentaBancariaId)).tipo === TIPO_TARJETA) {
        const desde = await conciliadoHastaDeLaTarjeta(operador, this.dependencias, {
          cuentaBancariaId,
          hastaDeLaUltima: ultima?.hasta ?? null,
        });
        const corteSiguiente = await cortes.siguienteDespuesDe(cuentaBancariaId, desde);
        return { conciliaciones, periodoSiguiente: null, corteSiguiente };
      }
      const siguiente = ultima
        ? periodoSiguiente({ anio: ultima.anio, mes: ultima.mes })
        : await periodoDeLaPrimera(operador, this.dependencias, cuentaBancariaId);
      return { conciliaciones, periodoSiguiente: siguiente, corteSiguiente: null };
    });
  }
}
