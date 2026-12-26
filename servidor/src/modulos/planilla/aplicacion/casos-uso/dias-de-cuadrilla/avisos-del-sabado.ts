import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { diaDeLaSemana } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import type { AvisoDelDia } from '../../dto/dia-de-cuadrilla.dto.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';

const SABADO = 6;

export interface SabadoDeLosAvisos {
  planes: PlanDeLaPersona[];
  fecha: string;
  cuadrillaId: string;
  /** Con horario corto no hay de qué avisar: salir a esa hora es lo normal. */
  horasDelDiaCorto: string | null;
}

const aviso = (mensaje: string): AvisoDelDia[] => [{ codigo: 'todos_pidieron_salir_antes', mensaje }];

/** Un sábado en que todos pidieron salir antes se le dice a la oficina: repetido, ya es costumbre (§6.4). */
export async function deTodosSalieronAntes(
  { consultas, delDiaCorto }: DependenciasDeDias,
  operador: Operador,
  { planes, fecha, cuadrillaId, horasDelDiaCorto }: SabadoDeLosAvisos,
): Promise<AvisoDelDia[]> {
  const presentes = planes.filter(({ persona }) => persona.situacion === 'presente');
  const todos = presentes.length > 0 && presentes.every(({ persona }) => persona.causa === 'acordado');
  if (!todos || horasDelDiaCorto !== null || diaDeLaSemana(fecha) !== SABADO) return [];
  const paraAvisar = await delDiaCorto.sabadosParaAvisar(operador);
  const anteriores = await consultas.sabadosAnteriores(cuadrillaId, fecha, paraAvisar - 1);
  const seguidos = anteriores.length === paraAvisar - 1 && anteriores.every(Boolean);
  if (!seguidos) return aviso('Es sábado y todos pidieron salir antes. Avise a la oficina.');
  return aviso(
    `Ya van ${paraAvisar} sábados en que todos salen antes. Avise a la oficina: quizá ya es costumbre y el sábado se debe completo.`,
  );
}
