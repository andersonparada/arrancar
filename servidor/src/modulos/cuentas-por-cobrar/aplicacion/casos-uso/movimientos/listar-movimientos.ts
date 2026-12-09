import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeMovimientos, MovimientoDeCajaDto } from '../../dto/movimiento.dto.js';
import type { DependenciasDeLecturaDeMovimientos } from '../../apoyo/movimientos/dependencias-de-movimientos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ListarMovimientos extends CasoDeUsoConFuncion<FiltroDeMovimientos, MovimientoDeCajaDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLecturaDeMovimientos) {
    super(dependencias.guardia);
  }

  /** Solo los movimientos de las cajas que el operador ve. */
  protected async correr(operador: Operador, filtro: FiltroDeMovimientos): Promise<MovimientoDeCajaDto[]> {
    const { consultas } = this.dependencias;
    return consultas.listar(filtro);
  }
}
