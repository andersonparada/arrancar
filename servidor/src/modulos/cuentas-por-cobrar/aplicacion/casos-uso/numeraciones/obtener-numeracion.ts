import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { NumeracionDto } from '../../dto/numeracion.dto.js';
import type { DependenciasDeNumeraciones } from '../../apoyo/numeraciones/dependencias-de-numeraciones.js';
import { presentarNumeraciones } from '../../apoyo/numeraciones/presentar-numeraciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Dependencias = Pick<DependenciasDeNumeraciones, 'guardia' | 'consultas' | 'cajas' | 'correlativos' | 'reloj'>;

export class ObtenerNumeracion extends CasoDeUsoConFuncion<string, NumeracionDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  protected async correr(operador: Operador, numeracionId: string): Promise<NumeracionDto> {
    const { consultas } = this.dependencias;
    const [numeracion] = await presentarNumeraciones(this.dependencias, operador, [
      await consultas.obtener(numeracionId),
    ]);
    return numeracion!;
  }
}
