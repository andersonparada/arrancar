import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esDiaDeDescanso } from '../../../dominio/calculo/calendario-de-calculo.js';
import type { SolicitudDeAsuetoDeEmpresa } from '../../dto/asueto-de-empresa.dto.js';
import type { DependenciasDeAsuetosDeEmpresa } from './dependencias-de-asuetos-de-empresa.js';

export const AVISO_DE_ASUETO_EN_DESCANSO =
  'Ese día es descanso de algunas personas: a quien gana por día se le pagará el séptimo y además este día.';

/** La fecha única o, en uno anual, la próxima vez que cae a partir de hoy. */
function proximaFecha({ repeticion, fecha, mes, dia }: SolicitudDeAsuetoDeEmpresa, hoy: string): string {
  if (repeticion === 'unica') return fecha!;
  const delAnio = (anio: number) => `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  const anio = Number(hoy.slice(0, 4));
  return delAnio(anio) >= hoy ? delAnio(anio) : delAnio(anio + 1);
}

/** Avisa si el asueto cae en el descanso de quien gana por día. */
export async function avisosDeDescanso(
  { consultas, reloj, diasDeLaSemana }: DependenciasDeAsuetosDeEmpresa,
  operador: Operador,
  solicitud: SolicitudDeAsuetoDeEmpresa,
): Promise<string[]> {
  const anclas = await consultas.anclasDeQuienGanaPorDia(solicitud.localidadId);
  const fecha = proximaFecha(solicitud, await reloj.hoy(operador));
  const dias = await diasDeLaSemana(operador);
  return anclas.some((ancla) => esDiaDeDescanso(fecha, ancla, dias)) ? [AVISO_DE_ASUETO_EN_DESCANSO] : [];
}
