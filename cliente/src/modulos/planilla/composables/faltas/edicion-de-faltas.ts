import type { DatosDeNovedad, MotivoDeAusencia } from '../../servicios/novedades.api';
import type { FaltaPorClasificar } from '../../servicios/dias-de-cuadrilla.tipos';
import { MOTIVOS_DE_AUSENCIA } from '../novedades/novedades-de-captura';

export const SITUACIONES_DE_FALTA = { falto: 'Faltó', permiso: 'Pidió permiso' } as const;

/** La ausencia de un día que clasifica esa falta. */
export const ausenciaDe = (falta: FaltaPorClasificar, motivo: MotivoDeAusencia): DatosDeNovedad => ({
  trabajadorId: falta.trabajadorId,
  fecha: falta.fecha,
  clase: 'ausencia',
  motivoDeAusencia: motivo,
  cantidad: '1',
});

/**
 * Cómo tratar lo que no fue falta. A quien es de planta y la empresa no le dio trabajo, el día se le paga (CT art. 61 g):
 * «Hoy no le tocaba» es solo para el descanso y para el eventual que no se llamó.
 */
export const AYUDA_DE_FALTAS = [
  'Si le tocaba descanso, o es eventual y ese día no se le llamó, corrija el día y marque «Hoy no le tocaba».',
  `Si es de planta y la empresa no le dio trabajo, ese día se le paga: regístrelo como «${MOTIVOS_DE_AUSENCIA.permiso_con_goce}».`,
  'Una suspensión de varios días se anota en Novedades con todos sus días.',
].join(' ');

/** Lo que avisa la planilla; nulo si no queda ninguna. */
export function textoDeFaltasEnPlanilla(cuantas: number, sePierde = false): string | null {
  if (!cuantas) return null;
  const faltas = cuantas === 1 ? '1 falta o permiso' : `${cuantas} faltas o permisos`;
  return `Hay ${faltas} de El día de la cuadrilla sin clasificar en este período. Mientras tanto, a quien cobra sueldo no se le descuenta${sePierde ? ' y a nadie se le quita el séptimo' : ''}.`;
}
