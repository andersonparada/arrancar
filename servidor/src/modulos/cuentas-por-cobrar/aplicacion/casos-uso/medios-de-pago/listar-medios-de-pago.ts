import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MedioDePagoDto } from '../../dto/medio-de-pago.dto.js';
import type { DependenciasDeMediosDePago } from './dependencias-de-medios-de-pago.js';
import { SembrarMediosDePago } from './sembrar-medios-de-pago.js';

type DependenciasDeLista = Pick<DependenciasDeMediosDePago, 'unidadDeTrabajo' | 'consultas' | 'repositorio'>;

/** Los medios de pago de la empresa, por nombre; si aún no tiene los de sistema, primero se le siembran. */
export class ListarMediosDePago {
  private readonly sembrar: SembrarMediosDePago;

  constructor(private readonly dependencias: DependenciasDeLista) {
    this.sembrar = new SembrarMediosDePago(dependencias);
  }

  ejecutar(operador: Operador): Promise<MedioDePagoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.sembrar.ejecutar(operador);
      return consultas.listar();
    });
  }
}
