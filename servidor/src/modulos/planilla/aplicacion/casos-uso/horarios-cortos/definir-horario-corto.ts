import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirHorarioBienEscrito, horarioQueRige } from '../../../dominio/horarios-cortos/horario-corto.js';
import type { HorarioCortoGuardado, HorarioCortoNuevo } from '../../puertos/puertos-de-horarios-cortos.js';
import { cuadrillaExistente } from '../cuadrillas/dependencias-de-cuadrillas.js';
import { RECURSO_DE_HORARIOS, type DependenciasDeHorarios } from './dependencias-de-horarios.js';

export type SolicitudDeHorario = Omit<HorarioCortoNuevo, 'id' | 'empresaId'>;

export interface HorarioDefinido {
  id: string;
  /** Los ya anotados desde esa fecha en ese día de la semana: no cambian. */
  diasAnotados: number;
}

function exigirSinRepetir(filas: HorarioCortoGuardado[], nuevo: SolicitudDeHorario): void {
  const repetido = filas.some(
    (f) =>
      f.estado === 'vigente' &&
      f.cuadrillaId === nuevo.cuadrillaId &&
      f.diaDeLaSemana === nuevo.diaDeLaSemana &&
      f.vigenteDesde === nuevo.vigenteDesde,
  );
  if (repetido) throw new RecursoDuplicado('Ya hay un horario de ese día desde esa fecha: anúlelo o escoja otra.');
}

export class DefinirHorarioCorto {
  constructor(private readonly dependencias: DependenciasDeHorarios) {}

  /**
   * Fija desde una fecha cómo se trabaja un día de la semana. No toca ningún día ya anotado.
   * @throws RecursoNoEncontrado, RecursoDuplicado, HorarioCortoInvalido
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeHorario): Promise<HorarioDefinido> {
    const { unidadDeTrabajo, horarios, cuadrillas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirHorarioBienEscrito(solicitud);
      const { cuadrillaId, diaDeLaSemana, vigenteDesde } = solicitud;
      if (cuadrillaId) await cuadrillaExistente(cuadrillas, cuadrillaId);
      const filas = await horarios.listar(cuadrillaId);
      exigirSinRepetir(filas, solicitud);
      const antes = horarioQueRige(filas, { cuadrillaId, diaDeLaSemana, fecha: vigenteDesde });
      const id = Identificador.nuevo().valor;
      await horarios.agregar({ ...solicitud, id, empresaId: operador.empresaId });
      const registro = { recurso: RECURSO_DE_HORARIOS, registroId: id, motivo: solicitud.motivo };
      await auditoria.registrar({ ...registro, accion: 'crear', anterior: antes });
      const desde = { cuadrillaId, diaDeLaSemana, desde: vigenteDesde };
      return { id, diasAnotados: await horarios.diasAnotados(desde) };
    });
  }
}
