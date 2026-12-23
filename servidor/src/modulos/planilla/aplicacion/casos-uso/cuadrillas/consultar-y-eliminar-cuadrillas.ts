import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { CuadrillaDto, FiltroDeCuadrillas, VistaDeCuadrilla } from '../../dto/cuadrilla.dto.js';
import { proyectarMontosDeCuadrilla } from '../../proyector-de-cuadrillas.js';
import {
  cuadrillaExistente,
  RECURSO_DE_CUADRILLAS,
  type DependenciasDeCuadrillas,
  type Operador,
} from './dependencias-de-cuadrillas.js';

export class ListarCuadrillas {
  constructor(private readonly dependencias: DependenciasDeCuadrillas) {}

  ejecutar(operador: Operador, filtro: FiltroDeCuadrillas, vista: VistaDeCuadrilla): Promise<CuadrillaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultas.listar(filtro)).map((cuadrilla) => proyectarMontosDeCuadrilla(cuadrilla, vista)),
    );
  }
}

export class ObtenerCuadrilla {
  constructor(private readonly dependencias: DependenciasDeCuadrillas) {}

  /** @throws RecursoNoEncontrado */
  ejecutar(operador: Operador, cuadrillaId: string, vista: VistaDeCuadrilla): Promise<CuadrillaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      proyectarMontosDeCuadrilla(await consultas.obtener(cuadrillaId), vista),
    );
  }
}

export class EliminarCuadrilla {
  constructor(private readonly dependencias: DependenciasDeCuadrillas) {}

  /** Solo la que nunca tuvo jornadas (la llave lo impide, aunque estén anuladas). @throws RecursoNoEncontrado */
  ejecutar(operador: Operador, cuadrillaId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await cuadrillaExistente(repositorio, cuadrillaId);
      const antes = await consultas.obtener(cuadrillaId);
      await repositorio.eliminar(Identificador.desde(cuadrillaId));
      await auditoria.registrar({
        recurso: RECURSO_DE_CUADRILLAS,
        registroId: cuadrillaId,
        accion: 'eliminar',
        anterior: antes,
      });
    });
  }
}
