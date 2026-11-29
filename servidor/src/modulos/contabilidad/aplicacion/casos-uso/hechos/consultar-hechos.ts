import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeHechos, PaginaDeHechosDto } from '../../dto/hecho.dto.js';
import type { DependenciasDeConsultaDeHechos } from './dependencias-de-hechos.js';

/** La bandeja de hechos de la empresa, con su estado y el error de los que fallaron (`hechos.ver`). */
export class ListarHechos {
  constructor(private readonly dependencias: DependenciasDeConsultaDeHechos) {}

  ejecutar(operador: Operador, filtro: FiltroDeHechos): Promise<PaginaDeHechosDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.consultas.listar(filtro));
  }
}
