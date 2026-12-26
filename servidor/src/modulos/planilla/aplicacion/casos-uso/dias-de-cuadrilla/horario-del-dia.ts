import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirElHorarioDelDia,
  type LoQueSeAceptaDelHorario,
} from '../../../dominio/dias-de-cuadrilla/horario-del-dia.js';
import { diaIso, horarioQueRige, type HorarioQueRige } from '../../../dominio/horarios-cortos/horario-corto.js';
import type { PermisosDelDia, SolicitudDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';

/** El horario que rige esa fecha para la cuadrilla. No pide ver horarios: quien anota lo necesita. */
export async function horarioDeLaFecha(
  { horarios }: Pick<DependenciasDeDias, 'horarios'>,
  { cuadrillaId, fecha }: { cuadrillaId: string; fecha: string },
): Promise<HorarioQueRige> {
  const filas = await horarios.listar(cuadrillaId);
  return horarioQueRige(filas, { cuadrillaId, diaDeLaSemana: diaIso(fecha), fecha });
}

export async function puedeResponderElHorario(
  { delDiaCorto }: Pick<DependenciasDeDias, 'delDiaCorto'>,
  operador: Operador,
  permisos: PermisosDelDia,
): Promise<boolean> {
  return permisos.puedeFijarElHorario || (await delDiaCorto.quienDice(operador)) === 'caporal';
}

interface Enviado {
  solicitud: SolicitudDeDia;
  permisos: PermisosDelDia;
  guardado?: LoQueSeAceptaDelHorario['guardado'];
}

/** @throws DiaNoSePuedeGuardar si el día no llega con el horario que corresponde. */
export async function exigirHorario(
  dependencias: DependenciasDeDias,
  operador: Operador,
  { solicitud, permisos, guardado }: Enviado,
): Promise<void> {
  const { fecha, personas } = solicitud;
  const horas = solicitud.horasDelDiaCorto ?? null;
  const dijoElSabado = horas === null && personas.some((p) => p.causaDelDiaIncompleto === 'horario_normal');
  const rige = await horarioDeLaFecha(dependencias, solicitud);
  // Solo responde quien manda horas o dice que es sábado corto: si no, no se lee la configuración.
  const responde = horas !== null || dijoElSabado;
  const puedeResponder = responde && (await puedeResponderElHorario(dependencias, operador, permisos));
  exigirElHorarioDelDia({ fecha, horas, dijoElSabado }, { rige, puedeResponder, guardado });
}
