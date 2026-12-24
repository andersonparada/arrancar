import type { HechoSinPartida } from '../../servicios/reportes.api';

const ANTICIPO = 'anticipo_anterior_al_inicio_por_revisar';
const LO_RECOGIDO = 'anulacion_de_lo_recogido_por_revisar';

/** Los pendientes que se marcan resueltos a mano: los que el contador atiende con su propia partida. */
export const seResuelveAMano = ({ origen, errorCodigo }: Pick<HechoSinPartida, 'origen' | 'errorCodigo'>): boolean =>
  origen === 'hecho' && (errorCodigo === ANTICIPO || errorCodigo === LO_RECOGIDO);

/** Qué hacer antes de marcarlo resuelto. */
export const resumenDeLaResolucion = (errorCodigo: string | null): string =>
  errorCodigo === ANTICIPO
    ? 'Primero haga su partida: si la caja de la apertura ya estaba rebajada, Debe caja y Haber cuentas por cobrar a ' +
      'empleados; si fue por conteo físico, Debe la cuenta de patrimonio de la apertura (o ajustes de ejercicios ' +
      'anteriores). Si la apertura no incluyó el anticipo, no hace falta partida.'
    : 'La apertura ya incluía lo que se anuló o corrigió. Pida al contador una partida que lo quite o lo corrija y ' +
      'después márquelo como resuelto.';

/** El motivo, de 10 a 300 letras, como lo exige el servidor. */
export function errorDelMotivoDeResolucion(motivo: string): string | null {
  const largo = motivo.trim().length;
  return largo < 10 || largo > 300 ? 'Explique qué hizo, con 10 a 300 letras.' : null;
}
