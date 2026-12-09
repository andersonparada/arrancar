import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MedioDePagoDto } from '../../dto/medio-de-pago.dto.js';
import type { DependenciasDeMediosDePago } from '../../apoyo/medios-de-pago/dependencias-de-medios-de-pago.js';
import { SembrarMediosDePago } from '../../apoyo/medios-de-pago/sembrar-medios-de-pago.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type DependenciasDeLista = Pick<DependenciasDeMediosDePago, 'guardia' | 'consultas' | 'repositorio'>;

/** Los medios de pago de la empresa, por nombre; si aún no tiene los de sistema, primero se le siembran. */
export class ListarMediosDePago extends CasoDeUsoConFuncion<void, MedioDePagoDto[]> {
  readonly requisito = exento(
    'Solo muestra la lista; la primera vez siembra los medios iniciales, sin depender de ninguna función',
  );

  private readonly sembrar: SembrarMediosDePago;

  constructor(private readonly dependencias: DependenciasDeLista) {
    super(dependencias.guardia);
    this.sembrar = new SembrarMediosDePago(dependencias);
  }

  protected async correr(operador: Operador): Promise<MedioDePagoDto[]> {
    const { consultas } = this.dependencias;
    await this.sembrar.ejecutar(operador);
    return consultas.listar();
  }
}
