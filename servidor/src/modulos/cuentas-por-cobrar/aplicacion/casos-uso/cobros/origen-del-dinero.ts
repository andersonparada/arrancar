import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  DatoDeCobroFaltante,
  MontoDeCobroInvalido,
  NotaNoLigable,
  NotaYaLigada,
} from '../../../dominio/cobros/errores-de-cobros.js';
import type {
  NotaParaCobrar,
  NotasDeBancos,
  OrdenesAlBanco,
  RepositorioDeCobros,
} from '../../puertos/puertos-de-cobros.js';
import type { PeticionDeCobro } from './peticion-de-cobro.js';

/** El dinero que entra en el cobro, antes de revisar lo que se aplica. */
export interface DineroPorRecibir {
  montoCentavos: number;
  /** La nota de Bancos ya bloqueada, si el cobro la liga. */
  nota: NotaParaCobrar | null;
}

interface Dependencias {
  notas: NotasDeBancos;
  banco: OrdenesAlBanco;
  cobros: RepositorioDeCobros;
}

/**
 * De dónde viene el dinero del cobro según su forma: de la nota de Bancos que se liga (se bloquea primero, Bancos antes
 * que Ventas y cobros), de un depósito que se ordena a Bancos, de lo que se cobró directo o de nada (solo retenciones).
 */
export class OrigenDelDinero {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws NotaNoLigable, NotaYaLigada, MontoDeCobroInvalido, DatoDeCobroFaltante */
  async preparar(pedido: PeticionDeCobro): Promise<DineroPorRecibir> {
    const montoCentavos = pedido.monto === undefined ? null : aCentavos(pedido.monto);
    if (pedido.forma === 'nota_ligada') return this.deLaNota(pedido, montoCentavos);
    if (pedido.forma === 'deposito' && !pedido.cuentaBancariaId) {
      throw new DatoDeCobroFaltante('cuentaBancariaId', 'Elija la cuenta bancaria donde entró el dinero.');
    }
    return { montoCentavos: montoCentavos ?? 0, nota: null };
  }

  /** Ordena a Bancos el depósito (nota de crédito «Cobros a clientes») y devuelve su movimiento. */
  async registrarElDeposito(
    operador: Operador,
    { cobroId, pedido, fecha }: { cobroId: string; pedido: PeticionDeCobro; fecha: string },
    { montoCentavos, beneficiario }: { montoCentavos: number; beneficiario: string },
  ): Promise<string> {
    const { movimientoId } = await this.dependencias.banco.registrarDeposito(operador, {
      cobroId,
      cuentaBancariaId: pedido.cuentaBancariaId!,
      fecha,
      montoCentavos,
      beneficiario,
      referencia: pedido.referencia?.trim() || null,
    });
    return movimientoId;
  }

  private async deLaNota(pedido: PeticionDeCobro, pedidoCentavos: number | null): Promise<DineroPorRecibir> {
    if (!pedido.movimientoId) throw new DatoDeCobroFaltante('movimientoId', 'Elija la nota de Bancos que se liga.');
    const nota = await this.dependencias.notas.bloquear(pedido.movimientoId);
    if (nota === null || !nota.ligable) throw new NotaNoLigable();
    if (await this.dependencias.cobros.notaLigada(nota.movimientoId)) throw new NotaYaLigada();
    if (pedidoCentavos !== null && pedidoCentavos !== nota.montoCentavos) {
      throw new MontoDeCobroInvalido('Un cobro con una nota de Bancos es por el monto completo de la nota.');
    }
    return { montoCentavos: nota.montoCentavos, nota };
  }
}
