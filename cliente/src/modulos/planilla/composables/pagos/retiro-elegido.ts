import type { Retiro } from '../../servicios/pagos.tipos';
import { avisoDeExcesoEnElRetiro, type EdicionDePago } from './edicion-de-pago';

const retiroElegido = (retiros: Retiro[], { forma, retiroId }: EdicionDePago): Retiro | undefined =>
  forma === 'retiro' ? retiros.find((r) => r.id === retiroId) : undefined;

/** El día desde el que se puede pagar con el retiro elegido; vacío si no sale de un retiro. */
export const retiradoEl = (retiros: Retiro[], edicion: EdicionDePago): string =>
  retiroElegido(retiros, edicion)?.fecha ?? '';

/** El aviso de que lo que se reparte pasa de lo que queda del retiro elegido, si es el caso. */
export function excesoDelRetiro(
  retiros: Retiro[],
  { edicion, total }: { edicion: EdicionDePago; total: number | null },
): string | null {
  return avisoDeExcesoEnElRetiro(total, retiroElegido(retiros, edicion)?.disponible ?? null);
}
