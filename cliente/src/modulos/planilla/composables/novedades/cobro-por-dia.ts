import type { Trabajador } from '../../servicios/trabajadores.api';
import type { Marca } from './novedades-de-captura';

/** Con qué se marca una celda de la grilla; `borrar` quita la marca. */
type MarcaOBorrar = Marca | 'borrar';

/**
 * Quien cobra por jornal, destajo o mixto devenga sus días con cada día completo o medio día que se anota. A quien tiene
 * sueldo ya se le pagan por el período: anotarle días se los pagaría dos veces, así que solo se le anotan faltas, horas
 * extra y unidades. Sin tipo de pago conocido no se adivina: tampoco se le ofrece el día (el servidor decide).
 */
export const cobraPorDia = (trabajador: Pick<Trabajador, 'tipoDePagoActual'>): boolean =>
  trabajador.tipoDePagoActual === 'jornal' ||
  trabajador.tipoDePagoActual === 'destajo' ||
  trabajador.tipoDePagoActual === 'mixto';

/** Las marcas que se le pueden poner a una persona: faltó siempre; día y medio día solo a quien cobra por día. */
export const marcasQueAplican = (cobra: boolean): Marca[] => (cobra ? ['dia', 'medio', 'ausencia'] : ['ausencia']);

/** Si el pincel se puede usar en la fila de esa persona (borrar y faltó siempre; día y medio día solo si cobra por día). */
export const pincelAplica = (pincel: MarcaOBorrar, cobra: boolean): boolean =>
  cobra || pincel === 'ausencia' || pincel === 'borrar';

/** La explicación que se le da a quien intenta anotar un día a una persona con sueldo. */
export const avisoDeSueldo = (nombre: string): string =>
  `${nombre} tiene sueldo: ya se le pagan sus días. Solo se le anota si faltó, y sus horas extra o unidades.`;
