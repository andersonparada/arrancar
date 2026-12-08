import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CajaDto } from '../../dto/caja.dto.js';
import type { DependenciasDeCajas } from '../../apoyo/cajas/dependencias-de-cajas.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** Las cajas que el operador ve (la directa la ven todos), ordenadas por nombre. */
export class ListarCajas extends CasoDeUsoConFuncion<void, CajaDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Pick<DependenciasDeCajas, 'guardia' | 'consultas'>) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador): Promise<CajaDto[]> {
    const { consultas } = this.dependencias;
    return consultas.listar();
  }
}
