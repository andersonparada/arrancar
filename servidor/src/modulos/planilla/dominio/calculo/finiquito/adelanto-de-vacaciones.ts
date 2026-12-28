import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { CERO, esMenor, menor, type Fraccion } from '../fraccion.js';
import { numeroDeTexto } from '../dinero.js';
import type { SaldoInicialDeFiniquito } from './tipos.js';

/** Lo que el saldo declara ya gozado del año de servicio que corría al corte, según dónde cae ese año al terminar. */
export interface AdelantoDeVacaciones {
  /** Los días que se suman a lo gozado del año en curso, porque la persona se va sin haber cumplido aquel año. */
  delAnioEnCurso: Fraccion;
  /** Los días que se restan del derecho del año que cumplió después del corte; nunca más que ese derecho. */
  delAnioCumplido: Fraccion;
  /** Se adelantó más que el derecho del año cumplido: el exceso no se cobra y se avisa. */
  excedeElAnioCumplido: boolean;
}

const NINGUNO: AdelantoDeVacaciones = { delAnioEnCurso: CERO, delAnioCumplido: CERO, excedeElAnioCumplido: false };

/**
 * El año del adelanto es el que incluye el día siguiente al corte: el que la persona aún no cumplía. Solo descuenta de
 * ese año, nunca de los días pendientes de otros (GOCE-0); si ya no es de los que se reclaman, no descuenta nada.
 */
export function adelantoDelSaldo(
  saldo: SaldoInicialDeFiniquito,
  datos: { porAnio: Fraccion; cumplidos: readonly Periodo[]; inicioDelAnioEnCurso: string },
): AdelantoDeVacaciones {
  const dias = numeroDeTexto(saldo.diasGozadosACuenta ?? '0');
  const diaDelAnio = sumarDias(saldo.fechaDeCorte, 1);
  if (diaDelAnio >= datos.inicioDelAnioEnCurso) return { ...NINGUNO, delAnioEnCurso: dias };
  if (!datos.cumplidos.some(({ desde, hasta }) => desde <= diaDelAnio && diaDelAnio <= hasta)) return NINGUNO;
  const excedeElAnioCumplido = esMenor(datos.porAnio, dias);
  return { ...NINGUNO, delAnioCumplido: menor(dias, datos.porAnio), excedeElAnioCumplido };
}
