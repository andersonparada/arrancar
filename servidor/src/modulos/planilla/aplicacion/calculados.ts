import type { ComputoDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';
import type { ReciboCalculado } from '../dominio/calculo/salida.js';
import type { PersonaParaCalcular } from './puertos/puertos-de-calculo.js';

/** Alguien sin recibo (un jornalero que no devengó nada, o quien aún no se puede liquidar) y por qué (§21.4, CT art. 88). */
export interface PersonaSinRecibo {
  trabajadorId: string;
  codigo: string;
  /** Qué pasó y qué hacer, con el nombre: solo quien quedó fuera de un finiquito por algo que se resuelve. */
  aviso?: string;
  /** La fecha que explica el motivo: la de fin de la relación que hay que liquidar primero. */
  fecha?: string;
}

/** Un recibo calculado con la persona a quien pertenece y, si es un finiquito, el detalle de cada prestación. */
export interface ReciboDeLaPersona {
  persona: PersonaParaCalcular;
  recibo: ReciboCalculado;
  computos?: ComputoDeFiniquito[];
  /** El período del recibo si no es el de la planilla (un finiquito: la fecha de fin de la relación). */
  periodo?: { desde: string; hasta: string };
  /** Las novedades que el recibo toma, si no son las de la persona (un goce en su planilla). */
  novedadIds?: string[];
}

/** Los recibos que salieron del cálculo y las personas que quedaron sin recibo. */
export interface Calculados {
  recibos: ReciboDeLaPersona[];
  sinRecibo: PersonaSinRecibo[];
}
