import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DatosDelEmisor, RepositorioDelEmisor } from '../../puertos/repositorio-del-emisor.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDelEmisor;
}

export const SIN_DATOS_DEL_EMISOR: DatosDelEmisor = { esDePractica: false, correoDeCopia: null };

export class ObtenerDatosDelEmisor {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<DatosDelEmisor> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => (await repositorio.obtener()) ?? SIN_DATOS_DEL_EMISOR);
  }
}
