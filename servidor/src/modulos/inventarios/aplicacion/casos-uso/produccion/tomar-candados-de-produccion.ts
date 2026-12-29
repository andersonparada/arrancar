import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import type { DependenciasDeAjustes } from '../ajustes/dependencias-de-ajustes.js';

type Orden = OrdenesEntreModulos['inventarios.tomar_candados_de_produccion'];

type Dependencias = Pick<DependenciasDeAjustes, 'unidadDeTrabajo' | 'ajustes' | 'almacen'>;

/** La orden `inventarios.tomar_candados_de_produccion`: el mismo orden de candados que al aprobar un ajuste. */
export class TomarCandadosDeProduccion {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { articuloIds, ajusteIds = [] }: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, ajustes, almacen } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await unoPorUno([...ajusteIds].sort(), (id) => ajustes.buscar(id, { bloquear: true }));
      await almacen.bloquear(articuloIds);
      return { tomados: true as const };
    });
  }
}
