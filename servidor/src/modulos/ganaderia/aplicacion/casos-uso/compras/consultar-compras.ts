import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CompraDto, FichaDeCompraDto, FiltroDeCompras } from '../../dto/compra.dto.js';
import type { DependenciasDeCompras } from './dependencias-de-compras.js';
import { fichaDeCompra } from './fichas-de-compras.js';

export class ListarCompras {
  constructor(private readonly dependencias: DependenciasDeCompras) {}

  ejecutar(operador: Operador, filtro: FiltroDeCompras): Promise<CompraDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

export class ObtenerCompra {
  constructor(private readonly dependencias: DependenciasDeCompras) {}

  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  ejecutar(operador: Operador, compraId: string): Promise<FichaDeCompraDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => fichaDeCompra(this.dependencias, compraId));
  }
}
