import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  constanciaADto,
  constanciaConRetenciones,
  retencionADto,
  type ConstanciaConRetencionesDto,
  type ConstanciaRecibidaDto,
  type RetencionRecibidaDto,
} from '../../dto/retenciones.dto.js';
import type { FiltroDeConstancias, FiltroDeRetenciones } from '../../puertos/puertos-de-retenciones.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

/** Las retenciones de la empresa, de la más reciente a la más antigua; por omisión solo las vigentes. */
export class ListarRetenciones {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  ejecutar(operador: Operador, filtro: FiltroDeRetenciones): Promise<RetencionRecibidaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => (await consultas.listar(filtro)).map(retencionADto));
  }
}

/** Las constancias de la empresa, de la más reciente a la más antigua; por omisión solo las vigentes. */
export class ListarConstancias {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  ejecutar(operador: Operador, filtro: FiltroDeConstancias): Promise<ConstanciaRecibidaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultas.listarConstancias(filtro)).map(constanciaADto),
    );
  }
}

/** Una constancia con las retenciones que ampara. */
export class ObtenerConstancia {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado si no existe o es de otra empresa. */
  ejecutar(operador: Operador, constanciaId: string): Promise<ConstanciaConRetencionesDto> {
    const { unidadDeTrabajo, constancias, retenciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const constancia = await constancias.buscar(constanciaId, false);
      if (!constancia) throw new RecursoNoEncontrado('La constancia');
      return constanciaConRetenciones(constancia, await retenciones.deLaConstancia(constanciaId));
    });
  }
}
