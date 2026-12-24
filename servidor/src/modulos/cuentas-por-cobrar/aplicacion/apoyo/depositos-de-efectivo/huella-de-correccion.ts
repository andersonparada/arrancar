import { createHash } from 'node:crypto';
import type { DepositoDeEfectivo, ReciboPorDepositar } from '../../../dominio/cobros/deposito-de-efectivo.js';

export interface LoQueSeHuellaDeLaCorreccion {
  anterior: Pick<DepositoDeEfectivo, 'id'>;
  pedido: {
    cuentaBancariaId: string;
    referencia?: string | undefined;
    motivoDeCorreccion: string;
  };
  calculado: {
    fecha: string;
    montoSinReciboCentavos: number;
    totalDeRecibosCentavos: number;
    montoDepositadoCentavos: number;
    motivoDeDiferencia: string | null;
  };
  fechaDeReversa: string;
  recibos: readonly Pick<ReciboPorDepositar, 'id' | 'montoCentavos'>[];
}

/** La huella que liga la autorización a la corrección de un depósito: la calcula solo el servidor. */
export function huellaDeCorreccion(datos: LoQueSeHuellaDeLaCorreccion): string {
  const { anterior, pedido, calculado, fechaDeReversa, recibos } = datos;
  const lista = [...recibos].sort((a, b) => a.id.localeCompare(b.id)).map((r) => [r.id, r.montoCentavos]);
  const canonica = [
    ...[1, 'corregir_deposito', anterior.id, pedido.cuentaBancariaId, calculado.fecha, fechaDeReversa, lista],
    ...[calculado.montoSinReciboCentavos, calculado.totalDeRecibosCentavos, calculado.montoDepositadoCentavos],
    ...[pedido.referencia?.trim() ?? '', calculado.motivoDeDiferencia, pedido.motivoDeCorreccion.trim()],
  ];
  return createHash('sha256').update(JSON.stringify(canonica)).digest('hex');
}
