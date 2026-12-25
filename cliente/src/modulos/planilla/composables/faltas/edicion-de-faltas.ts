import type { DatosDeNovedad, MotivoDeAusencia } from '../../servicios/novedades.api';
import type { FaltaPorClasificar } from '../../servicios/dias-de-cuadrilla.tipos';

export const SITUACIONES_DE_FALTA = { falto: 'Faltó', permiso: 'Pidió permiso' } as const;

/** La ausencia de un día que clasifica esa falta. */
export const ausenciaDe = (falta: FaltaPorClasificar, motivo: MotivoDeAusencia): DatosDeNovedad => ({
  trabajadorId: falta.trabajadorId,
  fecha: falta.fecha,
  clase: 'ausencia',
  motivoDeAusencia: motivo,
  cantidad: '1',
});

/** Lo que avisa la planilla; nulo si no queda ninguna. */
export function textoDeFaltasEnPlanilla(cuantas: number): string | null {
  if (!cuantas) return null;
  const faltas = cuantas === 1 ? '1 falta o permiso' : `${cuantas} faltas o permisos`;
  return `Hay ${faltas} de El día de la cuadrilla sin clasificar en este período. Mientras tanto, a quien cobra sueldo no se le descuenta.`;
}
