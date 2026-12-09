import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OperacionConTipoPorRevisar } from '../../../../core/contratos/multimoneda.contratos.js';
import type { ConsultasDePartidasEnMoneda } from '../../puertos/puertos-de-partidas-en-moneda.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type { DependenciasDeLasPartidas } from './responder-partidas-en-moneda-extranjera.js';

/**
 * Responde `multimoneda.operaciones_con_tipo_por_revisar` (§8.6) con las operaciones propias de este módulo en moneda
 * extranjera dentro del rango: saldos iniciales, pagos de la misma moneda de la cuenta, aplicaciones de notas y ajustes, con
 * el tipo con que se guardaron. Multimoneda compara con el tipo vigente hoy; aquí no se decide nada. Los documentos del
 * libro los informa Libro de compras, y los pagos cruzados con tipo acordado no entran porque su tipo no es el oficial (los cruzados sin acordado sí).
 */
export class ResponderOperacionesConTipoPorRevisar {
  private readonly consultas: ConsultasDePartidasEnMoneda;
  private readonly cargaInicial: CargaInicial;

  constructor({ consultas, cargaInicial }: DependenciasDeLasPartidas) {
    this.consultas = consultas;
    this.cargaInicial = cargaInicial;
  }

  async ejecutar(
    operador: Operador,
    datos: { desde: string; hasta: string },
  ): Promise<{ operaciones: OperacionConTipoPorRevisar[] }> {
    const { fechaDeInicio } = await this.cargaInicial.obtener(operador);
    const operaciones = await this.consultas.operaciones({ empresaId: operador.empresaId, ...datos, fechaDeInicio });
    return { operaciones };
  }
}
