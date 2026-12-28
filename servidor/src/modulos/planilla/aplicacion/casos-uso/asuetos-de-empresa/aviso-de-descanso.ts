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

export const avisoDeYaConcedido = (cual: string): string => `Ese día ya es ${cual}: se paga una sola vez.`;

/** El asueto de ley o la fiesta local que ya concede esa fecha. */
async function yaConcedido(
  { consultas, asuetosDeLey }: DependenciasDeAsuetosDeEmpresa,
  { localidadId }: SolicitudDeAsuetoDeEmpresa,
  fecha: string,
): Promise<string | null> {
  const deLey = (await asuetosDeLey(Number(fecha.slice(0, 4)))).find(
    (asueto) => asueto.fecha === fecha && asueto.aplicaA === 'todos',
  );
  if (deLey) return `asueto de ley («${deLey.nombre}»)`;
  const fiesta = await consultas.fiestaLocalEn(localidadId, fecha);
  return fiesta && `la fiesta de la localidad («${fiesta}»)`;
}

/** Lo que se avisa al registrarlo: que ya era asueto, o que cae en el descanso de quien gana por día. */
export async function avisosDeLaFecha(
  dependencias: DependenciasDeAsuetosDeEmpresa,
  operador: Operador,
  solicitud: SolicitudDeAsuetoDeEmpresa,
): Promise<string[]> {
  const { consultas, reloj, diasDeLaSemana } = dependencias;
  const fecha = proximaFecha(solicitud, await reloj.hoy(operador));
  const cual = await yaConcedido(dependencias, solicitud, fecha);
  const anclas = await consultas.anclasDeQuienGanaPorDia(solicitud.localidadId);
  const dias = await diasDeLaSemana(operador);
  const enDescanso = anclas.some((ancla) => esDiaDeDescanso(fecha, ancla, dias));
  return [...(cual ? [avisoDeYaConcedido(cual)] : []), ...(enDescanso ? [AVISO_DE_ASUETO_EN_DESCANSO] : [])];
}
