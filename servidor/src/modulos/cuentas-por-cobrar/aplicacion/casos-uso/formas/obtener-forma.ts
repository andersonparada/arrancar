import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FormaDeVentaDto } from '../../dto/forma-de-venta.dto.js';
import type { DependenciasDeFormas } from './dependencias-de-formas.js';

type Dependencias = Pick<DependenciasDeFormas, 'unidadDeTrabajo' | 'consultas'>;

export class ObtenerForma {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, formaId: string): Promise<FormaDeVentaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(formaId));
  }
}
