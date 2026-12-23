import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { SaldoInicialPosteriorAlInicio } from '../../dominio/saldos-iniciales/errores.js';
import type { ConsultasDeLaCarga } from '../puertos/puertos-de-saldos-iniciales.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  consultas: Pick<ConsultasDeLaCarga, 'saldosDesde'>;
}

/**
 * Escucha `empresas.fecha_de_inicio_por_cambiar`, dentro de la transacción de Empresas: ningún saldo inicial puede
 * quedar con fecha igual o posterior a la nueva. Vale también con la cartera apagada: lo cargado sigue ahí.
 */
export class ValidarFechaDeInicio extends CasoDeUsoConFuncion<{ fechaDeInicio: string }, void> {
  readonly requisito = exento('Solo lee y puede rechazar el cambio; no escribe en la cartera');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws SaldoInicialPosteriorAlInicio */
  protected async correr(_operador: Operador, { fechaDeInicio }: { fechaDeInicio: string }): Promise<void> {
    const cantidad = await this.dependencias.consultas.saldosDesde(fechaDeInicio);
    if (cantidad > 0) throw new SaldoInicialPosteriorAlInicio(cantidad, fechaDeInicio);
  }
}
