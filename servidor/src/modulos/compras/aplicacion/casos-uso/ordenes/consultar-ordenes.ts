import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenDto, OrdenResumenDto, VersionDeOrdenDto } from '../../dto/orden.dto.js';
import type { FiltroDeOrdenes } from '../../puertos/consultas-ordenes.js';
import { ordenLeida, type DependenciasDeOrdenes } from './dependencias.js';

export class ListarOrdenes {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  ejecutar(operador: Operador, filtro: FiltroDeOrdenes): Promise<OrdenResumenDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, () => consultas.listar(filtro));
  }
}

export class ObtenerOrden {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  ejecutar(operador: Operador, ordenId: string): Promise<OrdenDto> {
    return this.dependencias.unidadDeTrabajo.consultar(operador, () => ordenLeida(this.dependencias, ordenId));
  }
}

export class ListarVersionesDeOrden {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  ejecutar(operador: Operador, ordenId: string): Promise<VersionDeOrdenDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => {
      await ordenLeida(this.dependencias, ordenId);
      return consultas.versiones(ordenId);
    });
  }
}
