import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { desdeElInicio, primerDiaDelMes, periodoSiguiente } from '../../../dominio/periodos-de-planilla.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type { SugerenciaDePlanilla } from '../../dto/planilla.dto.js';
import { grupoExistente, type DependenciasDePlanillas } from './dependencias-de-planillas.js';

export class SugerirPlanilla {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDePlanillas,
      'unidadDeTrabajo' | 'consultas' | 'grupos' | 'reloj'
    > & {
      cargaInicial: CargaInicial;
    },
  ) {}

  /**
   * El período que sigue al último de una ordinaria del grupo (si no tiene, el del día anotado más antiguo desde el inicio
   * de la empresa, o el de hoy si no hay días) con la fecha de pago y el mes
   * del IGSS que se propondrían: ambas son el fin del período y se pueden cambiar al crearla. Si el período cruza el día
   * de inicio de la empresa, se propone desde ese día.
   * @throws RecursoNoEncontrado si el grupo no existe o el usuario no lo ve.
   */
  ejecutar(operador: Operador, grupoDePagoId: string): Promise<SugerenciaDePlanilla> {
    const { unidadDeTrabajo, consultas, grupos, reloj, cargaInicial } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const grupo = (await grupoExistente(grupos, grupoDePagoId)).instantanea();
      const ultimo = await consultas.ultimoPeriodoDelGrupo(grupoDePagoId);
      const { fechaDeInicio } = await cargaInicial.obtener(operador);
      const primerDiaAnotado =
        ultimo === null ? await consultas.primerDiaAnotado(grupoDePagoId, fechaDeInicio) : null;
      const referencia = primerDiaAnotado ?? (await reloj.hoy(operador));
      const periodo = desdeElInicio(periodoSiguiente(grupo, ultimo, referencia), fechaDeInicio);
      return {
        grupoDePagoId,
        ...periodo,
        inicioDeLaEmpresa: fechaDeInicio,
        primeraDelGrupo: ultimo === null,
        primerDiaAnotado,
        fechaDePago: periodo.hasta,
        mesDeSeguridadSocial: primerDiaDelMes(periodo.hasta),
      };
    });
  }
}
