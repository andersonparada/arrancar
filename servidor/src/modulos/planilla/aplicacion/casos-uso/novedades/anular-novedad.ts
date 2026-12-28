import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { GoceEnOrdinariaCalculada } from '../../../dominio/errores-de-vacaciones.js';
import type { Novedad } from '../../../dominio/novedad.js';
import { sumarDias } from '../../../dominio/periodos-de-planilla.js';
import type { ConsultasDeGoces } from '../../puertos/puertos-de-vacaciones.js';
import { novedadExistente, RECURSO_DE_NOVEDADES, type DependenciasDeNovedades } from './dependencias-de-novedades.js';

export class AnularNovedad {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeNovedades,
      'unidadDeTrabajo' | 'novedades' | 'consultas' | 'auditoria'
    > & { goces: Pick<ConsultasDeGoces, 'ordinarias'> },
  ) {}

  /**
   * Anula una novedad que ninguna planilla ha tomado. Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o el usuario no la ve.
   * @throws GoceEnOrdinariaCalculada si es un goce y una ordinaria calculada ya saltó sus días.
   * @throws NovedadYaAnulada o NovedadYaTomada si ya lo está o una planilla la usa.
   */
  ejecutar(operador: Operador, novedadId: string): Promise<void> {
    const { unidadDeTrabajo, novedades, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // El candado de la persona: anular un goce no corre a la vez que la aprobación de su finiquito.
      const { trabajadorId } = (await novedadExistente(novedades, novedadId)).instantanea();
      await novedades.bloquearPersonas([trabajadorId]);
      const novedad = await novedadExistente(novedades, novedadId);
      await this.exigirSinOrdinariaCalculada(novedad);
      const anterior = await consultas.obtener(novedadId);
      novedad.anular();
      await novedades.guardar(novedad);
      await auditoria.registrar({ recurso: RECURSO_DE_NOVEDADES, registroId: novedadId, accion: 'anular', anterior });
    });
  }

  /** La ordinaria calculada saltó los días del goce: anularlo sin recalcularla los dejaría sin pagar. */
  private async exigirSinOrdinariaCalculada(novedad: Novedad): Promise<void> {
    const { motivoDeAusencia, pagoDeVacaciones, trabajadorId, fecha, cantidad } = novedad.instantanea();
    if (motivoDeAusencia !== 'vacaciones' || pagoDeVacaciones === 'con_su_sueldo') return;
    const rango = { desde: fecha, hasta: sumarDias(fecha, Number(cantidad) - 1) };
    const ordinarias = await this.dependencias.goces.ordinarias(trabajadorId, rango);
    const calculada = ordinarias.find(({ estado }) => estado === 'calculada');
    if (calculada) throw new GoceEnOrdinariaCalculada(calculada.numero);
  }
}
