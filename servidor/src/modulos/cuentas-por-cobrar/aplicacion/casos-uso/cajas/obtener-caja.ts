import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CajaDto } from '../../dto/caja.dto.js';
import type { DependenciasDeCajas } from '../../apoyo/cajas/dependencias-de-cajas.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ObtenerCaja extends CasoDeUsoConFuncion<string, CajaDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Pick<DependenciasDeCajas, 'guardia' | 'consultas'>) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  protected async correr(operador: Operador, cajaId: string): Promise<CajaDto> {
    const { consultas } = this.dependencias;
    return consultas.obtener(cajaId);
  }
}
