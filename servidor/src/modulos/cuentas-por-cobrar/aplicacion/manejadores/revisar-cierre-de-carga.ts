import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { RevisionDeCierreDeModulo } from '../../../core/contratos/empresas.contratos.js';
import { revisarLaCarga, type DependenciasDeRevisarLaCarga } from '../apoyo/saldos-iniciales/revisar-la-carga.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../guardia-de-funciones.js';

type Dependencias = DependenciasDeRevisarLaCarga & { guardia: GuardiaDeFunciones };

/**
 * Responde `empresas.revisar_cierre_de_carga` (EM-2) con una sola respuesta del módulo, con solo avisos: turnos abiertos
 * y saldos iniciales de clientes.
 */
export class RevisarCierreDeCarga extends CasoDeUsoConFuncion<
  { fechaDeInicio: string },
  RevisionDeCierreDeModulo | null
> {
  readonly requisito = exento('Solo lee, y con la función apagada no dice nada de ella');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected correr(
    _operador: Operador,
    { fechaDeInicio }: { fechaDeInicio: string },
  ): Promise<RevisionDeCierreDeModulo | null> {
    return revisarLaCarga(this.dependencias, fechaDeInicio);
  }
}
