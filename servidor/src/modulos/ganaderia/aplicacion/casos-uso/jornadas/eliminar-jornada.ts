import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FuenteDeEventosDeJornada } from '../../puertos/eventos-de-jornadas.js';
import { jornadaExistente, type DependenciasDeJornadas } from './dependencias-de-jornadas.js';

export class EliminarJornada {
  constructor(private readonly dependencias: DependenciasDeJornadas) {}

  /**
   * Elimina la jornada con todo lo que se capturó en ella. Exige, además de `ganaderia.jornadas.eliminar`, el permiso
   * de eliminar de **cada** clase de evento que la jornada contiene; deja en la auditoría una entrada `eliminar` por
   * evento (con su DTO, bajo el recurso de su clase) y una de la jornada. Todo en la misma transacción.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws AccesoDenegado si falta el permiso de alguna clase de evento que contiene.
   */
  ejecutar(operador: Operador, jornadaId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, fuentesDeEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const jornada = await jornadaExistente(repositorio, jornadaId);
      const anterior = await consultas.obtener(jornadaId);
      for (const fuente of fuentesDeEventos) await this.eliminarEventos(operador, fuente, jornadaId);
      await repositorio.eliminar(jornada);
      await auditoria.registrar({ recurso: 'ganaderia.jornadas', registroId: jornadaId, accion: 'eliminar', anterior });
    });
  }

  private async eliminarEventos(
    operador: Operador,
    fuente: FuenteDeEventosDeJornada,
    jornadaId: string,
  ): Promise<void> {
    const { auditoria, permisos } = this.dependencias;
    const eventos = await fuente.eventos(jornadaId);
    if (eventos.length === 0) return;
    if (!(await permisos.tiene(operador, fuente.permiso))) throw new AccesoDenegado();
    for (const evento of eventos)
      await auditoria.registrar({
        recurso: fuente.recurso,
        registroId: evento.id,
        accion: 'eliminar',
        anterior: evento.dto,
      });
    await fuente.eliminar(jornadaId);
  }
}
