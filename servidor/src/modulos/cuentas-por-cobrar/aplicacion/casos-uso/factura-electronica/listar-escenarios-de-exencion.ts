import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EscenariosDeExencion } from '../../puertos/puertos-de-factura-electronica.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

type Escenarios = Awaited<ReturnType<EscenariosDeExencion['listar']>>;

export class ListarEscenariosDeExencion extends CasoDeUsoConFuncion<void, Escenarios> {
  readonly requisito = exento('Solo lee un catálogo');

  constructor(private readonly dependencias: { guardia: GuardiaDeFunciones; escenarios: EscenariosDeExencion }) {
    super(dependencias.guardia);
  }

  protected correr(operador: Operador): Promise<Escenarios> {
    return this.dependencias.escenarios.listar(operador);
  }
}
