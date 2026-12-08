import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { NumeracionDto } from '../../dto/numeracion.dto.js';
import type { DependenciasDeNumeraciones } from '../../apoyo/numeraciones/dependencias-de-numeraciones.js';
import { presentarNumeraciones } from '../../apoyo/numeraciones/presentar-numeraciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Dependencias = Pick<DependenciasDeNumeraciones, 'guardia' | 'consultas' | 'cajas' | 'correlativos' | 'reloj'>;

/** Las numeraciones de la empresa, con el próximo número de las que quien pregunta puede ver. */
export class ListarNumeraciones extends CasoDeUsoConFuncion<void, NumeracionDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<NumeracionDto[]> {
    const { consultas } = this.dependencias;
    return presentarNumeraciones(this.dependencias, operador, await consultas.listar());
  }
}
