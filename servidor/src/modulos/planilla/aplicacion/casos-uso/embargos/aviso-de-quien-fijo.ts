import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ReceptorDeLaOrden } from '../../puertos/puertos-de-liberaciones.js';

export interface AvisoDeLiberacion {
  codigo: 'aviso_quien_fijo_el_receptor';
  mensaje: string;
}

/** Quien puso a quién se entrega no autorizará: se avisa al pedir, sin bloquear (C1). */
export function avisosAlPedir(
  { usuarioId }: Operador,
  { fijadoPor, fijadoPorNombre }: ReceptorDeLaOrden,
): AvisoDeLiberacion[] {
  if (fijadoPor === usuarioId) return [];
  const mensaje =
    fijadoPor === null
      ? 'No consta quién puso a quién se entrega. Complete o corrija la entrega de la orden antes de pedir la liberación.'
      : `${fijadoPorNombre} puso a quién se entrega este dinero, así que no podrá autorizar. Tampoco podrá usted, si ` +
        `pide o registró la resolución. Si no hay una tercera persona que autorice, pida a ${fijadoPorNombre} que ` +
        'registre de nuevo la resolución y haga la solicitud; así podrá autorizar usted.';
  return [{ codigo: 'aviso_quien_fijo_el_receptor', mensaje }];
}
