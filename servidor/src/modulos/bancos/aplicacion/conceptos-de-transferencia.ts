import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { TIPO_TARJETA } from '../dominio/datos-de-tarjeta.js';
import { ConceptoDeTransferenciaNoAplica, TransferenciaEntreTarjetas } from '../dominio/errores-de-tarjeta.js';
import type { ConceptosDeMovimientos } from './conceptos-de-movimientos.js';
import type { ConsultasMovimientos } from './puertos/consultas-movimientos.js';

export const CLAVE_DE_PAGO_DE_TARJETA = 'pago_de_tarjeta_de_credito';
export const CLAVE_DE_ADELANTO_DE_TARJETA = 'adelanto_de_tarjeta_de_credito';

/** Los dos conceptos de sistema que sí se pueden elegir a mano en la transferencia de una tarjeta. */
const ELEGIBLES_DE_SISTEMA: readonly string[] = [CLAVE_DE_PAGO_DE_TARJETA, CLAVE_DE_ADELANTO_DE_TARJETA];

interface Dependencias {
  conceptos: ConceptosDeMovimientos;
  consultasMovimientos: ConsultasMovimientos;
}

interface Cuentas {
  cuentaOrigenId: string;
  cuentaDestinoId: string;
  /** El que eligió el usuario para la pata de la cuenta monetaria; sin elegir, el propuesto. */
  conceptoId?: string | null;
}

/** Los conceptos con que quedan las dos notas de una transferencia. */
export interface ConceptosDeLasNotas {
  debito: string;
  credito: string;
  /** El que guarda la transferencia: el de la pata de la cuenta monetaria; nulo si ninguna cuenta es tarjeta. */
  deLaTransferencia: string | null;
  /** La tarjeta es el origen: el cargo (adelanto de efectivo) puede pasar su límite de crédito. */
  cargaLaTarjeta: boolean;
}

/**
 * El concepto de cada nota de una transferencia (§4.5): entre cuentas de depósito, «Transferencias»; al pagar una
 * tarjeta, el concepto elegido en la pata de la cuenta monetaria (propuesto «Pago de tarjetas de crédito») y el de pago
 * en la tarjeta; al recibir un adelanto, el elegido (propuesto «Adelantos de efectivo») en ambas patas.
 */
export class ConceptosDeTransferencia {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws TransferenciaEntreTarjetas si las dos cuentas son tarjetas.
   * @throws ConceptoDeTransferenciaNoAplica si se eligió concepto y ninguna cuenta es tarjeta.
   * @throws ConceptoObligatorio, ConceptoDeSistemaNoSeElige, ConceptoInactivo o ConceptoIncompatible si el elegido no sirve.
   */
  async resolver(operador: Operador, cuentas: Cuentas): Promise<ConceptosDeLasNotas> {
    const { consultasMovimientos, conceptos } = this.dependencias;
    const origen = (await consultasMovimientos.perfilDe(cuentas.cuentaOrigenId)).tipo === TIPO_TARJETA;
    const destino = (await consultasMovimientos.perfilDe(cuentas.cuentaDestinoId)).tipo === TIPO_TARJETA;
    if (origen && destino) throw new TransferenciaEntreTarjetas();
    if (!origen && !destino) {
      if (cuentas.conceptoId) throw new ConceptoDeTransferenciaNoAplica();
      const { id } = await conceptos.deSistema(operador, 'transferencia');
      return { debito: id.valor, credito: id.valor, deLaTransferencia: null, cargaLaTarjeta: false };
    }
    return destino ? this.pagoDeTarjeta(operador, cuentas) : this.adelantoDeTarjeta(operador, cuentas);
  }

  private async pagoDeTarjeta(operador: Operador, { conceptoId }: Cuentas): Promise<ConceptosDeLasNotas> {
    const monetaria = await this.elegido(operador, conceptoId, { propuesto: CLAVE_DE_PAGO_DE_TARJETA, tipo: 'debito' });
    const tarjeta = await this.dependencias.conceptos.deSistema(operador, CLAVE_DE_PAGO_DE_TARJETA);
    return { debito: monetaria, credito: tarjeta.id.valor, deLaTransferencia: monetaria, cargaLaTarjeta: false };
  }

  private async adelantoDeTarjeta(operador: Operador, { conceptoId }: Cuentas): Promise<ConceptosDeLasNotas> {
    const credito = await this.elegido(operador, conceptoId, {
      propuesto: CLAVE_DE_ADELANTO_DE_TARJETA,
      tipo: 'credito',
    });
    const debito = await this.elegido(operador, credito, { propuesto: CLAVE_DE_ADELANTO_DE_TARJETA, tipo: 'debito' });
    return { debito, credito, deLaTransferencia: credito, cargaLaTarjeta: true };
  }

  /** El concepto elegido (o el propuesto si no se eligió), revisado con las reglas de las notas y su dirección. */
  private async elegido(
    operador: Operador,
    conceptoId: string | null | undefined,
    { propuesto, tipo }: { propuesto: string; tipo: 'credito' | 'debito' },
  ): Promise<string> {
    const { conceptos } = this.dependencias;
    if (!conceptoId) return (await conceptos.deSistema(operador, propuesto)).id.valor;
    const existente = await conceptos.existente(conceptoId);
    const clave = existente.instantanea().claveDeSistema;
    if (clave !== null && ELEGIBLES_DE_SISTEMA.includes(clave)) return conceptoId;
    return (await conceptos.elegido(conceptoId, tipo)).id.valor;
  }
}
