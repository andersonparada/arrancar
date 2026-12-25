import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AvisoDeEmpresa } from '../../servicios/datos-patronales.api';
import type { LaboresSinPlanilla } from '../../servicios/planillas.api';

const cuantas = (numero: number) => (numero === 1 ? '1 labor anotada' : `${numero} labores anotadas`);

/** El aviso de fin de mes: lo anotado en meses anteriores que ninguna planilla aprobada ha pagado. */
export function avisoDeLaboresSinPlanilla({ hasta, labores, incompletas, estimado }: LaboresSinPlanilla) {
  if (labores === 0) return [];
  const monto = estimado ? ` (unos ${formatearMonto(estimado)} con cargas, por confirmar)` : '';
  const faltan = incompletas > 0 ? ' Hay labores a las que les falta el precio o la cantidad.' : '';
  const aviso: AvisoDeEmpresa = {
    codigo: 'labores_sin_planilla',
    mensaje: `Hay ${cuantas(labores)} hasta el ${formatearFecha(hasta)} sin planilla aprobada${monto}. Calcule y apruebe su planilla.${faltan}`,
  };
  return [aviso];
}
