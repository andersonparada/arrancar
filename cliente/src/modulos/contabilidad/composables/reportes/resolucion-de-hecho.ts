import type { HechoSinPartida } from '../../servicios/reportes.api';

const ANTICIPO = 'anticipo_anterior_al_inicio_por_revisar';
const LO_RECOGIDO = 'anulacion_de_lo_recogido_por_revisar';
const SIN_REGLA = 'sin_regla_contable';
const RENTA_DEL_TRABAJO = 'destino_de_lo_no_liquidado_sin_regla';

const A_MANO: ReadonlyArray<string | null> = [ANTICIPO, LO_RECOGIDO, SIN_REGLA, RENTA_DEL_TRABAJO];

/** Los pendientes que se marcan resueltos a mano: los que el contador atiende con su propia partida. */
export const seResuelveAMano = ({ origen, errorCodigo }: Pick<HechoSinPartida, 'origen' | 'errorCodigo'>): boolean =>
  origen === 'hecho' && A_MANO.includes(errorCodigo);

const RESUMENES: Partial<Record<string, string>> = {
  [ANTICIPO]:
    'Primero haga su partida: si la caja de la apertura ya estaba rebajada, Debe caja y Haber cuentas por cobrar a ' +
    'empleados; si fue por conteo físico, Debe la cuenta de patrimonio de la apertura (o ajustes de ejercicios ' +
    'anteriores). Si la apertura no incluyó el anticipo, no hace falta partida.',
  [SIN_REGLA]:
    'La contabilidad todavía no registra este movimiento sola. Haga lo que dice su motivo (usted o el contador) y ' +
    'después márquelo como resuelto.',
  [RENTA_DEL_TRABAJO]:
    'La contabilidad todavía no registra sola lo que quedó sin liquidar como renta del trabajo. Haga la partida de ' +
    'toda la liquidación (usted o el contador), con su devolución o reembolso si los hubo, y después márquelo como ' +
    'resuelto.',
};

const DE_LO_RECOGIDO =
  'La apertura ya incluía lo que se anuló o corrigió. Pida al contador una partida que lo quite o lo corrija y ' +
  'después márquelo como resuelto.';

/** Qué hacer antes de marcarlo resuelto. */
export const resumenDeLaResolucion = (errorCodigo: string | null): string =>
  (errorCodigo ? RESUMENES[errorCodigo] : null) ?? DE_LO_RECOGIDO;

/** El motivo, de 10 a 300 letras, como lo exige el servidor. */
export function errorDelMotivoDeResolucion(motivo: string): string | null {
  const largo = motivo.trim().length;
  return largo < 10 || largo > 300 ? 'Explique qué hizo, con 10 a 300 letras.' : null;
}
