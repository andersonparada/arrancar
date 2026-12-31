import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

export interface PoliticaDeProduccion {
  /** Si los sueldos y el gas entran al costo. */
  incluirManoDeObra: boolean;
  /** Desde qué porcentaje de diferencia se pregunta qué pasó; 0, siempre; nulo, nunca. */
  diferenciaQuePideExplicacion: number | null;
  /** Puntos de aprovechamiento desde los que se pregunta, cuando todo se pesa; 0, siempre; nulo, nunca. */
  puntosDeAprovechamiento: number | null;
  /** El código del lote se pone solo (`L-año-número`). */
  codigoAutomatico: boolean;
}

export interface LectorDePoliticaDeProduccion {
  paraEmpresa(operador: Operador): Promise<PoliticaDeProduccion>;
}
