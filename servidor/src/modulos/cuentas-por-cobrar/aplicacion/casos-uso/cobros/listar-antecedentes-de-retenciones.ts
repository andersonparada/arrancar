import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AntecedenteDeRetencion } from '../../../dominio/cobros/retencion-parecida.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';

/**
 * De qué saldo inicial viene cada retención del cliente, para que la ventana del cobro advierta antes de informar otra
 * igual. Completa la lista que da Libro de ventas; solo lee.
 */
export class ListarAntecedentesDeRetenciones extends CasoDeUsoConFuncion<string, AntecedenteDeRetencion[]> {
  readonly requisito = exento('Solo lee.');

  constructor(
    private readonly dependencias: {
      guardia: GuardiaDeFunciones;
      cobros: Pick<RepositorioDeCobros, 'antecedentesDeRetenciones'>;
    },
  ) {
    super(dependencias.guardia);
  }

  protected correr(_operador: Operador, clienteId: string): Promise<AntecedenteDeRetencion[]> {
    return this.dependencias.cobros.antecedentesDeRetenciones(clienteId);
  }
}
