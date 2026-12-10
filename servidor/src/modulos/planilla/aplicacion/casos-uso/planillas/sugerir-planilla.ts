import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { primerDiaDelMes, periodoSiguiente } from '../../../dominio/periodos-de-planilla.js';
import type { SugerenciaDePlanilla } from '../../dto/planilla.dto.js';
import { grupoExistente, type DependenciasDePlanillas } from './dependencias-de-planillas.js';

export class SugerirPlanilla {
  constructor(
    private readonly dependencias: Pick<DependenciasDePlanillas, 'unidadDeTrabajo' | 'consultas' | 'grupos' | 'reloj'>,
  ) {}

  /**
   * El período que sigue al último de una ordinaria del grupo (o el de hoy, si no tiene) con la fecha de pago y el mes
   * del IGSS que se propondrían: ambas son el fin del período y se pueden cambiar al crearla.
   * @throws RecursoNoEncontrado si el grupo no existe o el usuario no lo ve.
   */
  ejecutar(operador: Operador, grupoDePagoId: string): Promise<SugerenciaDePlanilla> {
    const { unidadDeTrabajo, consultas, grupos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const grupo = (await grupoExistente(grupos, grupoDePagoId)).instantanea();
      const ultimo = await consultas.ultimoPeriodoDelGrupo(grupoDePagoId);
      const periodo = periodoSiguiente(grupo, ultimo, await reloj.hoy(operador));
      return {
        grupoDePagoId,
        ...periodo,
        fechaDePago: periodo.hasta,
        mesDeSeguridadSocial: primerDiaDelMes(periodo.hasta),
      };
    });
  }
}
