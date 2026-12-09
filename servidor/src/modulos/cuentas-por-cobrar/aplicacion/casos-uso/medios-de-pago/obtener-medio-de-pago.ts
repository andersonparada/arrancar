import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MedioDePagoDto } from '../../dto/medio-de-pago.dto.js';
import type { DependenciasDeMediosDePago } from '../../apoyo/medios-de-pago/dependencias-de-medios-de-pago.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ObtenerMedioDePago extends CasoDeUsoConFuncion<string, MedioDePagoDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Pick<DependenciasDeMediosDePago, 'guardia' | 'consultas'>) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  protected async correr(operador: Operador, medioDePagoId: string): Promise<MedioDePagoDto> {
    const { consultas } = this.dependencias;
    return consultas.obtener(medioDePagoId);
  }
}
