import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FormaDeVentaDto } from '../../dto/forma-de-venta.dto.js';
import type { DependenciasDeFormas } from './dependencias-de-formas.js';

type Dependencias = Pick<DependenciasDeFormas, 'unidadDeTrabajo' | 'consultas'>;

/** Las formas de venta de la empresa, ordenadas por nombre. */
export class ListarFormas {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<FormaDeVentaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
