import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import { esVisible, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { DependenciasDeDescuentos } from './dependencias-de-descuentos.js';
import type { DependenciasDeCondonacion } from './registrar-condonacion.js';

export class ListarCondonaciones {
  constructor(
    private readonly dependencias: Pick<DependenciasDeDescuentos, 'unidadDeTrabajo' | 'consultas'> &
      Pick<DependenciasDeCondonacion, 'condonaciones'>,
  ) {}

  /**
   * Las condonaciones de un descuento, también las anuladas, de la más antigua a la más reciente. Piden ver montos.
   * @throws MontosSinPermiso o RecursoNoEncontrado
   */
  ejecutar(operador: Operador, { descuentoId, vista }: { descuentoId: string; vista: VistaDeDescuentos }) {
    if (!vista.verMontos) throw new MontosSinPermiso('Para ver las condonaciones necesita ver montos.');
    const { unidadDeTrabajo, consultas, condonaciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!esVisible(await consultas.obtener(descuentoId), vista)) throw new RecursoNoEncontrado('El descuento');
      const lista = await condonaciones.listarDe(descuentoId);
      return lista.map(({ montoCentavos, registradaPor, ...resto }) => ({
        ...resto,
        registradaPor,
        monto: montoCentavos === null ? null : deCentavos(montoCentavos),
      }));
    });
  }
}
