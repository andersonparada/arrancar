import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import { aAbonoDto, type AbonoDto } from '../../dto/abono.dto.js';
import { esVisible, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { DependenciasDeAbonos } from './dependencias-de-abonos.js';

export class ListarAbonos {
  constructor(private readonly dependencias: Pick<DependenciasDeAbonos, 'unidadDeTrabajo' | 'consultas' | 'abonos'>) {}

  /**
   * Los abonos y reintegros de un descuento, del más antiguo al más reciente. Son dinero de la persona: piden ver montos.
   * @throws MontosSinPermiso o RecursoNoEncontrado (también si es un embargo y no ve embargos).
   */
  ejecutar(operador: Operador, datos: { descuentoId: string; vista: VistaDeDescuentos }): Promise<AbonoDto[]> {
    if (!datos.vista.verMontos) throw new MontosSinPermiso('Para ver los abonos necesita ver montos.');
    const { unidadDeTrabajo, consultas, abonos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descuento = await consultas.obtener(datos.descuentoId);
      if (!esVisible(descuento, datos.vista)) throw new RecursoNoEncontrado('El descuento');
      return (await abonos.listarDe(datos.descuentoId)).map(aAbonoDto);
    });
  }
}
