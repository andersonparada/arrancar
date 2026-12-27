import type { CausaDeDevolucion } from '../../servicios/embargos-de-mas.tipos';
import type { Autorizacion } from '../../servicios/embargos.tipos';

const REVISE_EL_OFICIO =
  'Revisé el oficio, o confirmé que no existe, y esta persona no tiene esa orden o ya está registrada en otra';

const REVISE_LA_RESOLUCION =
  'Revisé la resolución del juzgado (el original o una copia de la que llegó a la empresa) y coincide con estos datos';
const REVISE_LO_CORREGIDO = 'Revisé el oficio y dice lo que está en la columna «Queda»';

const REVISE_LA_PENSION =
  'Revisé el oficio: es por alimentos, desde el principio, y coincide con la persona, el expediente y quien recibe';

/** En una devolución de más, lo que se confirma depende del porqué. */
const DE_LA_DEVOLUCION: Partial<Record<CausaDeDevolucion, string>> = {
  error_de_registro: 'Confirmo que ningún oficio válido ordenaba retener este dinero',
  tras_el_cese: 'Confirmo que ninguna resolución posterior le da otro destino a este dinero',
};
const SIN_OTRO_DESTINO = 'Revisé el oficio y ninguna resolución le da otro destino a este dinero';

type Solicitud = Pick<Autorizacion, 'tipo' | 'cambio' | 'resolucionId' | 'causa'>;

/** Sin resolución, quien cambia a quién entregar desde «el oficio no lo dice» tiene que haberlo leído. */
function alCambiarLaEntrega({ cambio, resolucionId }: Solicitud): string | null {
  const desdeNoLoDice = cambio?.anterior.entrega_ordenada === 'no_lo_dice';
  return desdeNoLoDice && !resolucionId ? 'Revisé el oficio y dice a quién entregar' : null;
}

const CASILLAS: Partial<Record<Autorizacion['tipo'], (solicitud: Solicitud) => string | null>> = {
  terminar_por_error: () => REVISE_EL_OFICIO,
  devolver_de_mas: ({ causa }) => (causa && DE_LA_DEVOLUCION[causa]) || SIN_OTRO_DESTINO,
  corregir_clase: ({ cambio }) =>
    cambio?.nuevo.clase === 'embargo_alimentos' ? REVISE_LA_PENSION : REVISE_LO_CORREGIDO,
  corregir_lo_que_pide: () => REVISE_LO_CORREGIDO,
  liberar: () => REVISE_LA_RESOLUCION,
  reasignar: () => REVISE_LA_RESOLUCION,
  cambiar_entrega: alCambiarLaEntrega,
};

/** La casilla que hay que marcar para autorizar; `null` si la solicitud no la lleva. */
export const casillaDeAutorizar = (solicitud: Solicitud): string | null =>
  CASILLAS[solicitud.tipo]?.(solicitud) ?? null;
