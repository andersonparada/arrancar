import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { planDeSalidaAProduccion } from '../../../dominio/salida-a-produccion.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { RegistroConOrigen } from '../../kardex/registro-con-origen.js';
import type { RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';

type Datos = OrdenesEntreModulos['inventarios.registrar_salida_a_produccion']['datos'];

/**
 * La orden `inventarios.registrar_salida_a_produccion`: saca de la bodega los insumos que consume una producción (una
 * aplicación de Cultivos, una orden de producción), al costo del método. Responde el costo; es idempotente por origen.
 */
export class RegistrarSalidaAProduccion extends RegistroConOrigen<Datos> {
  constructor(dependencias: DependenciasDelKardex) {
    super(dependencias, 'salida_a_produccion');
  }

  protected planDe(orden: Datos, resueltos: RenglonesResueltos) {
    return planDeSalidaAProduccion({
      fecha: orden.fecha,
      bodegaId: orden.bodegaId,
      origen: orden.origen,
      observaciones: orden.observaciones ?? null,
      renglones: resueltos.renglones,
    });
  }
}
