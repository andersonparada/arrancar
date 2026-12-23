import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { ClaseSinCartera } from '../../../core/contratos/libro-de-ventas.contratos.js';
import { claseDeDocumento, tieneCartera, type TipoDeDocumento } from '../tipos-de-documento.js';
import { saldoPendienteSinCartera, type ComponentesDelSaldoSinCartera } from './liquidacion-de-anulacion.js';

export interface ComponentesDelSaldoAFavor {
  vigente: boolean;
  tipo: TipoDeDocumento;
  /** `saldo_a_favor_sin_cartera` del registro (solo lo tienen las notas), en centavos. */
  alRegistrar: number;
  /** El que dejó la anulación de un documento cobrado de contado, en centavos. */
  alAnular: number;
  bajasVigentes: number;
}

/**
 * Lo que el cliente tiene a favor fuera de la cartera: el de una nota vigente, o el que dejó la anulación de un documento
 * que carga (la anulación de una nota cancela su saldo), menos lo ya ingresado.
 */
export function saldoAFavorPendiente(componentes: ComponentesDelSaldoAFavor): number {
  const { vigente, tipo, alRegistrar, alAnular, bajasVigentes } = componentes;
  const esAbono = claseDeDocumento(tipo) === 'abono';
  const dejado = vigente ? alRegistrar : esAbono ? 0 : alAnular;
  return Math.max(0, dejado - bajasVigentes);
}

export interface SaldosSinCartera {
  porCobrar: ComponentesDelSaldoSinCartera;
  aFavor: ComponentesDelSaldoAFavor;
}

/**
 * Lo que el documento tiene fuera de la cartera, por clase; lo por cobrar solo cuenta mientras está vigente. Un saldo
 * negativo (la cartera tiene de más) solo sale si ya hubo un ingreso.
 */
export function pendientesDe({ porCobrar, aFavor }: SaldosSinCartera): { clase: ClaseSinCartera; saldo: number }[] {
  const debe = aFavor.vigente ? saldoPendienteSinCartera(porCobrar) : 0;
  const pendientes: { clase: ClaseSinCartera; saldo: number }[] = [
    { clase: 'por_cobrar_sin_cartera', saldo: debe < 0 && porCobrar.bajasVigentes === 0 ? 0 : debe },
    { clase: 'saldo_a_favor_sin_cartera', saldo: saldoAFavorPendiente(aFavor) },
  ];
  return pendientes.filter(({ saldo }) => saldo !== 0);
}

/** Lo que se le dice a quien ve que la cartera recibió más de lo que la factura debe hoy. */
export const carteraConDeMas = (centavos: number): string =>
  `La cartera tiene Q${deCentavos(centavos)} de más de esta factura.`;

/** El aviso a quien cambia algo de un documento ya ingresado y deja saldo fuera de la cartera (o de más en ella). */
export function avisoTrasElIngreso(saldoCentavos: number): string[] {
  if (saldoCentavos > 0) return [`Quedan Q${deCentavos(saldoCentavos)} por ingresar en «Por cobrar sin cartera».`];
  return saldoCentavos < 0 ? [carteraConDeMas(-saldoCentavos)] : [];
}

/** Por qué lo pendiente no puede pasar a la cartera; `null` si puede. */
export function impedimentoParaLaCartera(documento: {
  tipo: TipoDeDocumento;
  clienteId: string | null;
  saldoCentavos?: number;
}): string | null {
  if ((documento.saldoCentavos ?? 0) < 0) return carteraConDeMas(-documento.saldoCentavos!);
  if (!tieneCartera(documento.tipo)) return 'La factura especial y el recibo no entran a la cartera.';
  if (documento.clienteId === null) return 'El documento no tiene cliente: la cartera necesita a quién cobrarle.';
  return null;
}
