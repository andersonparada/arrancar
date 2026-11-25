import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ajusteSegunLaVista, type AjusteDto, type FiltrosDeAjustes } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { DependenciasDeAjustes } from './dependencias-de-ajustes.js';

/** La lista de ajustes de las bodegas que el usuario ve (con `ajustes.ver`). */
export class ListarAjustes {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  ejecutar(operador: Operador, filtros: FiltrosDeAjustes, vista: VistaDelKardex): Promise<AjusteDto[]> {
    const { unidadDeTrabajo, consultasDeAjustes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultasDeAjustes.listar(filtros)).map((ajuste) => ajusteSegunLaVista(ajuste, vista)),
    );
  }
}

/** Un ajuste con sus líneas. */
export class ObtenerAjuste {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  /** @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega. */
  ejecutar(operador: Operador, ajusteId: string, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo, consultasDeAjustes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      ajusteSegunLaVista(await consultasDeAjustes.obtener(ajusteId), vista),
    );
  }
}
