import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConceptoDeCajaDto } from '../../dto/concepto-de-caja.dto.js';
import type { DependenciasDeConceptosDeCaja } from '../../apoyo/conceptos-de-caja/dependencias-de-conceptos-de-caja.js';
import { SembrarConceptosDeCaja } from '../../apoyo/conceptos-de-caja/sembrar-conceptos-de-caja.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type DependenciasDeLista = Pick<DependenciasDeConceptosDeCaja, 'guardia' | 'consultas' | 'repositorio'>;

/** Los conceptos de caja de la empresa, por nombre; si aún no tiene ninguno, primero se le siembra la lista inicial. */
export class ListarConceptosDeCaja extends CasoDeUsoConFuncion<void, ConceptoDeCajaDto[]> {
  readonly requisito = exento(
    'Solo muestra la lista; la primera vez siembra los conceptos iniciales, sin depender de ninguna función',
  );

  private readonly sembrar: SembrarConceptosDeCaja;

  constructor(private readonly dependencias: DependenciasDeLista) {
    super(dependencias.guardia);
    this.sembrar = new SembrarConceptosDeCaja(dependencias);
  }

  protected async correr(operador: Operador): Promise<ConceptoDeCajaDto[]> {
    const { consultas } = this.dependencias;
    await this.sembrar.ejecutar(operador);
    return consultas.listar();
  }
}
