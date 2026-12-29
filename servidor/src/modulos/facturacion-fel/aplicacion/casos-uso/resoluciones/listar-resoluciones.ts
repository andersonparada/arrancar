import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioDeResoluciones, ResolucionRegistrada } from '../../puertos/repositorio-de-resoluciones.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeResoluciones;
}

export class ListarResoluciones {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<ResolucionRegistrada[]> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => repositorio.listar());
  }
}
