import type { DecisionDeNotaRechazada, OrigenDeNotaRechazada } from '../../dominio/nota-rechazada-por-la-sat.js';

/** Una nota de la venta que la SAT rechazó; el dinero, como texto con dos decimales. */
export interface NotaRechazadaDto {
  id: string;
  origen: OrigenDeNotaRechazada;
  debito: boolean;
  /** «serie-número» de la rechazada. */
  documento: string;
  total: string;
  /** Su mes ya se declaró y sigue rebajando el IVA hasta que alguien lo confirme decidiendo. */
  faltaConfirmarElMes: boolean;
  decision: DecisionDeNotaRechazada | null;
  decisiones: DecisionDeNotaRechazada[];
  puedeEmitirOtra: boolean;
  /** La otra ya se pidió y espera al certificador. */
  enTramite: boolean;
  errorDeLaNueva: string | null;
  reemplazadaPor: string | null;
  /** Lo que hay que revisar a mano (una retención que no se pudo reajustar, un mes declarado). */
  avisos: string[];
}
