import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DatosDePlanilla } from '../../../dominio/datos-de-planilla.js';
import { GrupoDePagoInactivo, PeriodoFueraDelGrupo, PlanillaYaExiste } from '../../../dominio/errores-de-planilla.js';
import {
  esPeriodoDelGrupo,
  esPrimerPeriodoDesdeElInicio,
  primerDiaDelMes,
} from '../../../dominio/periodos-de-planilla.js';
import type { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import type { FechaDePagoDeVacaciones } from '../../fecha-de-pago-de-vacaciones.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type { PeriodosDesdeElInicio } from '../../periodos-desde-el-inicio.js';
import { Planilla } from '../../../dominio/planilla.js';
import {
  proyectarMontosDePlanilla,
  type PlanillaDto,
  type SolicitudDePlanilla,
  type VistaDeMontos,
} from '../../dto/planilla.dto.js';
import { grupoExistente, type DependenciasDePlanillas } from './dependencias-de-planillas.js';

/** Los datos de una ordinaria: la fecha de pago y de devengo salen del fin del período y el mes del IGSS, de ese mismo día. */
function datosDeOrdinaria(solicitud: SolicitudDePlanilla, localidadId: string | null): DatosDePlanilla {
  return {
    grupoDePagoId: solicitud.grupoDePagoId,
    tipo: 'ordinaria',
    complementaA: null,
    desde: solicitud.desde,
    hasta: solicitud.hasta,
    fechaDePago: solicitud.fechaDePago ?? solicitud.hasta,
    fechaDeDevengo: solicitud.hasta,
    mesDeSeguridadSocial: solicitud.mesDeSeguridadSocial ?? primerDiaDelMes(solicitud.hasta),
    localidadId,
  };
}

/** En las vacaciones devengo y pago son el mismo día, y al IGSS se declara en el mes en que se paga (Acuerdo 1421, art. 9). */
function datosDeVacaciones(
  solicitud: SolicitudDePlanilla,
  { localidadId, fechaDePago }: { localidadId: string | null; fechaDePago: string },
): DatosDePlanilla {
  return {
    ...datosDeOrdinaria(solicitud, localidadId),
    tipo: 'vacaciones',
    fechaDePago,
    fechaDeDevengo: fechaDePago,
    mesDeSeguridadSocial: solicitud.mesDeSeguridadSocial ?? primerDiaDelMes(fechaDePago),
  };
}

export type DependenciasDeCrearPlanilla = DependenciasDePlanillas & {
  cargaInicial: CargaInicial;
  desdeElInicio: Pick<PeriodosDesdeElInicio, 'exigir'>;
  pagoDeVacaciones: Pick<FechaDePagoDeVacaciones, 'proponer'>;
};

export class CrearPlanilla {
  constructor(private readonly dependencias: DependenciasDeCrearPlanilla) {}

  /**
   * Crea una planilla ordinaria en borrador para un período completo del grupo de pago (o, la primera, desde el día de
   * inicio de la empresa), o una de vacaciones para los goces que empiezan en un rango del mismo mes, con su número
   * correlativo por empresa y año. Todavía no tiene recibos: el cálculo los crea.
   * @throws RecursoNoEncontrado si el grupo no existe o el usuario no lo ve.
   * @throws PeriodoAnteriorAlInicio si el período terminó antes del inicio de la empresa.
   * @throws GrupoDePagoInactivo, PeriodoFueraDelGrupo, PlanillaInvalida o PlanillaYaExiste si no cumple las reglas.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDePlanilla, vista: VistaDeMontos): Promise<PlanillaDto> {
    const { unidadDeTrabajo, planillas, consultas, grupos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const grupo = (await grupoExistente(grupos, solicitud.grupoDePagoId)).instantanea();
      if (!grupo.activo) throw new GrupoDePagoInactivo();
      const datos = await this.datos(operador, grupo, solicitud);
      await this.dependencias.desdeElInicio.exigir(operador, datos);
      const planilla = Planilla.crear(Identificador.desde(operador.empresaId), {
        datos,
        numeracion: await this.numerar(datos.hasta),
      });
      await planillas.agregar(planilla);
      return proyectarMontosDePlanilla(await consultas.obtener(planilla.id.valor), vista);
    });
  }

  /** Los datos de la ordinaria, con su período del grupo, o los de la de vacaciones, cuyo rango es libre. */
  private async datos(
    operador: Operador,
    grupo: Readonly<ReturnType<GrupoDePago['instantanea']>>,
    solicitud: SolicitudDePlanilla,
  ): Promise<DatosDePlanilla> {
    if (solicitud.tipo === 'vacaciones') return this.deVacaciones(operador, grupo, solicitud);
    const datos = datosDeOrdinaria(solicitud, grupo.localidadId);
    await this.exigirPeriodo(operador, grupo, datos);
    if (await this.dependencias.consultas.hayOrdinariaQueSeCruza(grupo.id.valor, datos)) throw new PlanillaYaExiste();
    return datos;
  }

  /** Sin fecha de pago escrita, se propone el último día hábil antes de salir. */
  private async deVacaciones(
    operador: Operador,
    grupo: Readonly<ReturnType<GrupoDePago['instantanea']>>,
    solicitud: SolicitudDePlanilla,
  ): Promise<DatosDePlanilla> {
    const fechaDePago =
      solicitud.fechaDePago ?? (await this.dependencias.pagoDeVacaciones.proponer(operador, grupo, solicitud.desde));
    return datosDeVacaciones(solicitud, { localidadId: grupo.localidadId, fechaDePago });
  }

  /** @throws PeriodoFueraDelGrupo si no es un período del grupo ni el primero desde el inicio de la empresa. */
  private async exigirPeriodo(
    operador: Operador,
    grupo: Readonly<ReturnType<GrupoDePago['instantanea']>>,
    datos: DatosDePlanilla,
  ): Promise<void> {
    if (esPeriodoDelGrupo(grupo, datos)) return;
    const { fechaDeInicio } = await this.dependencias.cargaInicial.obtener(operador);
    if (!esPrimerPeriodoDesdeElInicio(grupo, datos, fechaDeInicio)) throw new PeriodoFueraDelGrupo(grupo.periodicidad);
  }

  /** El siguiente número de la empresa; el año es el del fin del período si la empresa no reinicia cada año. */
  private async numerar(hasta: string): Promise<{ numero: number; anio: number }> {
    const { numero, anio } = await this.dependencias.correlativos.siguiente('planilla.planillas', hasta);
    return { numero, anio: anio || Number(hasta.slice(0, 4)) };
  }
}
