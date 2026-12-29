import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltrosDeRecetas, RecetaDto, RecetaEnListaDto, VistaDeRecetas } from '../../dto/receta.dto.js';
import type { DependenciasDeRecetas } from './dependencias-de-recetas.js';
import { recetaParaVer } from './recortar-receta.js';

export class ListarRecetas {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  ejecutar(operador: Operador, filtros: FiltrosDeRecetas): Promise<RecetaEnListaDto[]> {
    const { unidadDeTrabajo, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => consultas.listar(filtros, await reloj.hoy(operador)));
  }
}

export class ObtenerReceta {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /** @throws RecursoNoEncontrado. */
  ejecutar(operador: Operador, { recetaId, vista }: { recetaId: string; vista: VistaDeRecetas }): Promise<RecetaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => recetaParaVer(await consultas.obtener(recetaId), vista));
  }
}
