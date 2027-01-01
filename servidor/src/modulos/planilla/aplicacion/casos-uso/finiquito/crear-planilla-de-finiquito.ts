import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DatosDePlanilla } from '../../../dominio/datos-de-planilla.js';
import { FiniquitoDeshabilitado } from '../../../dominio/errores-de-finiquito.js';
import { GrupoDePagoInactivo } from '../../../dominio/errores-de-planilla.js';
import { primerDiaDelMes } from '../../../dominio/periodos-de-planilla.js';
import { Planilla } from '../../../dominio/planilla.js';
import {
  proyectarMontosDePlanilla,
  type PlanillaDto,
  type SolicitudDePlanilla,
  type VistaDeMontos,
} from '../../dto/planilla.dto.js';
import type { PeriodosDesdeElInicio } from '../../periodos-desde-el-inicio.js';
import type { PoliticasDeFiniquito } from '../../puertos/puertos-de-finiquito.js';
import { grupoExistente, type DependenciasDePlanillas } from '../planillas/dependencias-de-planillas.js';

/** La planilla de finiquito creada: los embargos y anticipos ya los retiene el cálculo (PL-8f). */
export type PlanillaDeFiniquitoCreada = PlanillaDto;

export interface DependenciasDeCrearFiniquito extends DependenciasDePlanillas {
  politicasDeFiniquito: PoliticasDeFiniquito;
  desdeElInicio: Pick<PeriodosDesdeElInicio, 'exigir'>;
}

/** Los datos de un finiquito: el rango son las fechas de fin; la fecha de pago y de devengo salen del último día del rango. */
function datosDeFiniquito(solicitud: SolicitudDePlanilla, localidadId: string | null): DatosDePlanilla {
  return {
    grupoDePagoId: solicitud.grupoDePagoId,
    tipo: 'finiquito',
    complementaA: null,
    desde: solicitud.desde,
    hasta: solicitud.hasta,
    fechaDePago: solicitud.fechaDePago ?? solicitud.hasta,
    fechaDeDevengo: solicitud.hasta,
    mesDeSeguridadSocial: solicitud.mesDeSeguridadSocial ?? primerDiaDelMes(solicitud.hasta),
    localidadId,
  };
}

export class CrearPlanillaDeFiniquito {
  constructor(private readonly dependencias: DependenciasDeCrearFiniquito) {}

  /**
   * Crea en borrador la planilla de finiquito de un grupo de pago: liquida a quienes terminaron su relación con fecha de fin
   * dentro del rango (hasta 31 días). Todavía no tiene recibos: calcular los crea, uno por relación (§23.4.2).
   * @throws FiniquitoDeshabilitado si la empresa liquida fuera de Arrancar.
   * @throws RecursoNoEncontrado si el grupo no existe o el usuario no lo ve.
   * @throws PeriodoAnteriorAlInicio si el rango termina antes del inicio de la empresa.
   * @throws GrupoDePagoInactivo o PlanillaInvalida si las fechas o el grupo no sirven.
   */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDePlanilla,
    vista: VistaDeMontos,
  ): Promise<PlanillaDeFiniquitoCreada> {
    const { unidadDeTrabajo, planillas, consultas, grupos, politicasDeFiniquito, correlativos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await politicasDeFiniquito.leer(operador)).habilitado) throw new FiniquitoDeshabilitado();
      const grupo = (await grupoExistente(grupos, solicitud.grupoDePagoId)).instantanea();
      if (!grupo.activo) throw new GrupoDePagoInactivo();
      const datos = datosDeFiniquito(solicitud, grupo.localidadId);
      await this.dependencias.desdeElInicio.exigir(operador, datos);
      const { numero, anio } = await correlativos.siguiente('planilla.planillas', datos.hasta);
      const planilla = Planilla.crear(Identificador.desde(operador.empresaId), {
        datos,
        numeracion: { numero, anio: anio || Number(datos.hasta.slice(0, 4)) },
      });
      await planillas.agregar(planilla);
      const creada = proyectarMontosDePlanilla(await consultas.obtener(planilla.id.valor), vista);
      return creada;
    });
  }
}
