import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeInventario } from '../../../dominio/inventario.js';
import type { InventarioDto, InventarioResumenDto } from '../../dto/inventario.dto.js';
import type { DependenciasDeInventarios } from './dependencias-de-inventarios.js';

type DependenciasDeConsulta = Pick<DependenciasDeInventarios, 'unidadDeTrabajo' | 'consultas'>;

export class ListarInventarios {
  constructor(private readonly dependencias: DependenciasDeConsulta) {}

  /** Los inventarios de la empresa, el más reciente primero, con su conteo; puede filtrarse por estado. */
  ejecutar(operador: Operador, filtro: { estado?: EstadoDeInventario } = {}): Promise<InventarioResumenDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.consultas.listar(filtro));
  }
}

export class ObtenerInventario {
  constructor(private readonly dependencias: DependenciasDeConsulta) {}

  /**
   * El inventario con sus renglones y sobrantes; si está cerrado, lo que propone hacer.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   */
  ejecutar(operador: Operador, id: string): Promise<InventarioDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.consultas.obtener(id));
  }
}
