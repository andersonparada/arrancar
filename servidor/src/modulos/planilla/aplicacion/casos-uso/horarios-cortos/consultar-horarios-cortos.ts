import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { horarioQueRige, type HorarioQueRige } from '../../../dominio/horarios-cortos/horario-corto.js';
import type { HorarioCortoGuardado } from '../../puertos/puertos-de-horarios-cortos.js';
import { cuadrillaExistente } from '../cuadrillas/dependencias-de-cuadrillas.js';
import type { DependenciasDeHorarios } from './dependencias-de-horarios.js';

export interface HorariosCortosDto {
  hoy: string;
  /** Lo que rige hoy en cada día de la semana que alguna vez se definió. */
  rigen: ({ diaDeLaSemana: number } & HorarioQueRige)[];
  /** Todos, del más reciente al más viejo: los próximos son los de fecha posterior a hoy. */
  horarios: HorarioCortoGuardado[];
}

export class ConsultarHorariosCortos {
  constructor(private readonly dependencias: DependenciasDeHorarios) {}

  /**
   * El horario que rige, los que vienen y el historial: de la empresa o, con cuadrilla, los de ella y los de la empresa.
   * @throws RecursoNoEncontrado si la cuadrilla no existe o no se ve.
   */
  ejecutar(operador: Operador, cuadrillaId: string | null): Promise<HorariosCortosDto> {
    const { unidadDeTrabajo, horarios, cuadrillas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (cuadrillaId) await cuadrillaExistente(cuadrillas, cuadrillaId);
      const filas = await horarios.listar(cuadrillaId);
      const hoy = await reloj.hoy(operador);
      const dias = [...new Set(filas.map(({ diaDeLaSemana }) => diaDeLaSemana))].sort();
      const rigen = dias.map((diaDeLaSemana) => ({
        diaDeLaSemana,
        ...horarioQueRige(filas, { cuadrillaId, diaDeLaSemana, fecha: hoy }),
      }));
      return { hoy, rigen, horarios: filas };
    });
  }
}
