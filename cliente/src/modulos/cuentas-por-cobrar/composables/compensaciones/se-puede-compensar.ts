import type { PropuestaDeCompensacion } from '../../servicios/tipos-de-compensaciones';
import { centavos } from './edicion-de-compensacion';

/** Con saldo en ambos lados, aunque algo falte por autorizar: la pantalla lo dirá. */
export const hayEnLosDosLados = ({ porCobrar, porPagar }: PropuestaDeCompensacion): boolean =>
  [porCobrar, porPagar].every((lado) => lado.some(({ saldo }) => centavos(saldo) > 0));
