import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { novedadExistente, RECURSO_DE_NOVEDADES, type DependenciasDeNovedades } from './dependencias-de-novedades.js';

export class AnularNovedad {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeNovedades,
      'unidadDeTrabajo' | 'novedades' | 'consultas' | 'auditoria'
    >,
  ) {}

  /**
   * Anula una novedad que ninguna planilla ha tomado. Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o el usuario no la ve.
   * @throws NovedadYaAnulada o NovedadYaTomada si ya lo está o una planilla la usa.
   */
  ejecutar(operador: Operador, novedadId: string): Promise<void> {
    const { unidadDeTrabajo, novedades, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // El candado de la persona: anular un goce no corre a la vez que la aprobación de su finiquito.
      const { trabajadorId } = (await novedadExistente(novedades, novedadId)).instantanea();
      await novedades.bloquearPersonas([trabajadorId]);
      const novedad = await novedadExistente(novedades, novedadId);
      const anterior = await consultas.obtener(novedadId);
      novedad.anular();
      await novedades.guardar(novedad);
      await auditoria.registrar({ recurso: RECURSO_DE_NOVEDADES, registroId: novedadId, accion: 'anular', anterior });
    });
  }
}
