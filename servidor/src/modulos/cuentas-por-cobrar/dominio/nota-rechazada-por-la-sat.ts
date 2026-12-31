/**
 * La nota de crédito, de abono o de débito que la SAT rechazó después de certificada (FEL-C18B, dictamen del
 * 31/12/2026, caso 2): qué se puede decidir y cuándo se puede emitir otra. Sin base ni red.
 */
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { sumarMeses } from './intereses/fechas.js';

export const ORIGENES_DE_NOTA_RECHAZADA = ['nota_de_venta', 'devolucion'] as const;
export type OrigenDeNotaRechazada = (typeof ORIGENES_DE_NOTA_RECHAZADA)[number];

/** `sin_efecto` quita un cobro adicional; `volver_a_cobrar` quita una rebaja. */
export const DECISIONES_DE_NOTA_RECHAZADA = ['mantener', 'volver_a_cobrar', 'sin_efecto'] as const;
export type DecisionDeNotaRechazada = (typeof DECISIONES_DE_NOTA_RECHAZADA)[number];

export interface HechosDeNotaRechazada {
  origen: OrigenDeNotaRechazada;
  tipoDte: string;
  decision: DecisionDeNotaRechazada | null;
  /** El Libro ya dejó de rebajar el IVA; solo importa en las de crédito. */
  sinRebajar: boolean;
  /** Ya hay otra pedida al certificador. */
  enTramite: boolean;
  /** Otra certificada ya la reemplazó. */
  reemplazada: boolean;
}

export const esDeDebito = (tipoDte: string): boolean => tipoDte === 'NDEB';

/** Sin nada que decidir ya: se reemplazó, hay otra en camino o ya se deshizo lo que documentaba. */
const cerrada = ({ decision, enTramite, reemplazada }: HechosDeNotaRechazada): boolean =>
  enTramite || reemplazada || (decision !== null && decision !== 'mantener');

/**
 * Lo que se puede decidir ahora, sin ninguna marcada de antemano. La devolución sí ocurrió: solo se mantiene. Lo que se
 * mantuvo todavía puede deshacerse.
 */
export function decisionesDe(nota: HechosDeNotaRechazada): DecisionDeNotaRechazada[] {
  if (cerrada(nota)) return [];
  const deshacer: DecisionDeNotaRechazada[] = esDeDebito(nota.tipoDte)
    ? ['sin_efecto']
    : nota.origen === 'devolucion'
      ? []
      : ['volver_a_cobrar'];
  return nota.decision === null ? ['mantener', ...deshacer] : deshacer;
}

/** La de crédito se emite cuando la rechazada ya dejó de rebajar: si no, contaría dos veces. */
export const sePuedeEmitirOtra = (nota: HechosDeNotaRechazada): boolean =>
  !cerrada(nota) && (esDeDebito(nota.tipoDte) || nota.sinRebajar);

/** La rebaja de una nota de venta que todavía no tiene otra nota ni se volvió a cobrar. */
export const rebajaSinResolver = (nota: HechosDeNotaRechazada): boolean =>
  nota.origen === 'nota_de_venta' &&
  !esDeDebito(nota.tipoDte) &&
  !nota.reemplazada &&
  (nota.decision === null || nota.decision === 'mantener');

export class DecisionNoAdmitida extends ReglaDeNegocioInfringida {
  readonly codigo = 'decision_no_admitida';

  constructor() {
    super('Eso ya no se puede decidir de esta nota: vuelva a cargar la venta.');
  }
}

export class NoSePuedeEmitirOtraNota extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_se_puede_emitir_otra_nota';
}

export class RebajaRechazadaSinResolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'rebaja_rechazada_sin_resolver';

  constructor(salida: string) {
    super(`La SAT rechazó una rebaja de esta venta: ${salida}`);
  }
}

export class RebajaSinAbonoEnLaCartera extends ReglaDeNegocioInfringida {
  readonly codigo = 'rebaja_sin_abono_en_la_cartera';

  constructor() {
    super('No se encontró en la cartera la rebaja que se quiere volver a cobrar: revise el estado de cuenta.');
  }
}

export class OtraNotaEnTramite extends ReglaDeNegocioInfringida {
  readonly codigo = 'otra_nota_en_tramite';

  constructor() {
    super('Se pidió de nuevo una nota de esta venta y el certificador no ha respondido: espere su respuesta.');
  }
}

export class MotivoDeLaDecisionRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_la_decision_requerido';

  constructor() {
    super('Escriba el motivo (al menos 5 letras).');
  }
}

const MESES_DE_LA_NOTA_DE_DEBITO = 2;

/** @throws NoSePuedeEmitirOtraNota pasados los dos meses de la factura: se cobra con factura nueva (VCJ-15). */
export function exigirDebitoATiempo(fechaDeLaFactura: string, hoy: string): void {
  if (hoy <= sumarMeses(fechaDeLaFactura, MESES_DE_LA_NOTA_DE_DEBITO)) return;
  throw new NoSePuedeEmitirOtraNota(
    'Pasaron más de dos meses de la factura: ese cobro se documenta con una factura nueva, no con otra nota de débito.',
  );
}
