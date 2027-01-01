import type { CostoEnCultivos } from '../../puertos/costo-en-cultivos.js';
import type { PeriodosDesdeElInicio } from '../../periodos-desde-el-inicio.js';
import type { RetencionesDeLaPlanilla } from '../../puertos/puertos-de-retenciones-de-la-planilla.js';
import type { DependenciasDeRemedida } from './retenciones-al-aprobar.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import { esDePrestacionAnual, type TipoDePlanilla } from '../../../dominio/datos-de-planilla.js';
import { MesDeIgssPresentado } from '../../../dominio/declaraciones/errores-de-declaracion.js';
import { PeriodoContableCerrado, PlanillaFueraDeAlcance } from '../../../dominio/errores-de-planilla.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import type { CalculadorDeLaPlanilla } from '../../calculador-de-planilla.js';
import type { ControlDeLoPagado } from '../../control-de-lo-pagado.js';
import type { DiasComunesEnDescanso } from '../../dias-comunes-en-descanso.js';
import type { PendientesDeDestajo } from '../../pendientes-de-destajo.js';
import type { RecargosEnDiaComun } from '../../recargos-en-dia-comun.js';
import type { PrestacionesDeMas } from '../../prestaciones-de-mas.js';
import type { LectorDeComisionesGuardadas } from '../../puertos/puertos-de-comisiones.js';
import type { RepartidorDeCostos } from '../../repartidor-de-costos.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { DiasAlAprobar } from '../../puertos/puertos-de-dias-al-aprobar.js';
import type { JornadasAlAprobar } from '../../puertos/puertos-de-jornadas-al-aprobar.js';
import type { PoliticasDeLaPlanilla } from '../../puertos/puertos-de-calculo.js';
import type { CierreDeDescuentos, ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type {
  CierreDeEmbargosAlTerminar,
  EmbargosDelFiniquito,
  PoliticasDeDescuentosDelFiniquito,
} from '../../puertos/puertos-de-descuentos-del-finiquito.js';
import type { RegistroDeIntervinientes } from '../../puertos/puertos-de-planillas.js';
import type { PoliticasContables, RepositorioDeProvisiones } from '../../puertos/puertos-de-provisiones.js';
import type {
  ConsultasDeAprobacion,
  ConsultasDeCambios,
  ConsultasDeRecibos,
  RepositorioDeRecibos,
} from '../../puertos/puertos-de-recibos.js';
import type { RevisionDeLaPlanilla } from '../../dias-sin-anotar/revision-de-la-planilla.js';
import type { SueldoDeLosComplementos } from '../../sueldo-de-los-complementos.js';
import type { AsuetosDeLaPlanilla } from '../../asuetos-de-la-planilla.js';
import type { DependenciasDePlanillas } from './dependencias-de-planillas.js';

/** Lo que usan los casos de uso que calculan, ajustan, aprueban y anulan una planilla. */
export interface DependenciasDeCalculo extends DependenciasDePlanillas {
  /** Que no se cree ni se apruebe una planilla de antes del inicio de la empresa (CT-ORI-p). */
  desdeElInicio: Pick<PeriodosDesdeElInicio, 'exigir'>;
  calculador: CalculadorDeLaPlanilla;
  /** A qué tarjetas y destinos va cada línea de cada recibo (PL-11a). */
  repartidor: RepartidorDeCostos;
  politicas: PoliticasDeLaPlanilla;
  recibos: RepositorioDeRecibos;
  consultasDeRecibos: ConsultasDeRecibos;
  aprobacion: ConsultasDeAprobacion;
  cambios: ConsultasDeCambios;
  intervinientes: RegistroDeIntervinientes;
  periodos: PeriodosContables;
  eventos: PublicadorEventos;
  /** Lo hecho con las provisiones y la política contable: el cargo de C2 se calcula al aprobar (PL-CT). */
  provisiones: RepositorioDeProvisiones;
  politicasContables: PoliticasContables;
  /** Terminar los descuentos cubiertos al aprobar y reabrirlos al anular. */
  descuentos: CierreDeDescuentos;
  consultasDeDescuentos: Pick<ConsultasDeDescuentos, 'obtener' | 'nombreDelTrabajador'>;
  /** Terminar los embargos al aprobar un finiquito, si la empresa lo pide (PL-8f). */
  embargosAlTerminar: CierreDeEmbargosAlTerminar;
  /** Lo que el finiquito consideró de cada embargo, para revisarlo al pagar (PL-8b). */
  embargosDelFiniquito: Pick<EmbargosDelFiniquito, 'anotarConsiderados'>;
  politicasDeEmbargos: Pick<PoliticasDeDescuentosDelFiniquito, 'alTerminarLaRelacion'>;
  /** Que un aguinaldo o un Bono 14 no se paguen dos veces (PL-20b). */
  loPagado: Pick<
    ControlDeLoPagado,
    'bloquearPersonas' | 'exigirAlDia' | 'exigirNadieLoResto' | 'avisosAlAnular' | 'topeDeLaPrestacion'
  >;
  prestacionesDeMas: Pick<PrestacionesDeMas, 'de'>;
  /** Que un complemento de vacaciones no se apruebe con la ordinaria de sus días anulada (PL-COM-e). */
  sueldoDeLosComplementos: Pick<SueldoDeLosComplementos, 'exigirEnLaPlanilla'>;
  /** Que el asueto de una comisión no se pague dos veces ni se quede sin pagar (PL-COM-d). */
  comisionesGuardadas: Pick<LectorDeComisionesGuardadas, 'conComisionesCambiadas' | 'asuetosDeLaPlanilla'>;
  /** Las jornadas de cuadrilla que la planilla todavía no paga (PL-CU). */
  jornadas: JornadasAlAprobar;
  /** Lo que los días de cuadrilla todavía deben (PL-DIA). */
  diasDeCuadrilla: DiasAlAprobar;
  /** Los días comunes anotados en asueto o descanso, que impiden aprobar (BONI-1). */
  diasComunes: Pick<DiasComunesEnDescanso, 'de'>;
  recargos: Pick<RecargosEnDiaComun, 'de'>;
  destajo: Pick<PendientesDeDestajo, 'de'>;
  /** Los asuetos de la empresa que la planilla debe traer (ASU-EMP). */
  asuetos: Pick<AsuetosDeLaPlanilla, 'exigirAlDia' | 'sinPagar' | 'conceptoParaElRecargo' | 'porVenir'>;
  /** Los días sin anotar y las labores sin destino, que se avisan antes de aprobar. */
  revision: RevisionDeLaPlanilla;
  /** La mano de obra de las siembras, que Cultivos recibe al aprobar y suelta al anular (PL-11b). */
  costoEnCultivos: CostoEnCultivos;
  /** Lo retenido para terceros que aprobar y anular no pueden dejar sin respaldo (§43). */
  retenciones: RetencionesDeLaPlanilla;
  /** Para volver a medir, al aprobar, lo que se devuelve de más con la planilla (PL-EMB-2c). */
  loRetenido: DependenciasDeRemedida['loRetenido'];
  politicasDeRetenciones: DependenciasDeRemedida['politicasDeRetenciones'];
  devoluciones: DependenciasDeRemedida['devoluciones'];
  autorizaciones: DependenciasDeRemedida['autorizaciones'];
}

/** Calcular, aprobar y ajustar tocan dinero de las personas: exigen ver montos (§10.1). @throws MontosSinPermiso */
export function exigirMontos(vista: VistaDeMontos): void {
  if (!vista.verMontos) {
    throw new MontosSinPermiso('Para calcular, ajustar o aprobar una planilla necesita el permiso de ver montos.');
  }
}

/**
 * Quien calcula, aprueba o anula debe ver todos los recibos de la planilla (§10.1): si no ve alguna localidad o grupo del
 * período, otra persona lo hace. Con la planilla sin recibos todavía no hay nada que ocultar.
 * @throws PlanillaFueraDeAlcance
 */
export async function exigirAlcanceCompleto(aprobacion: ConsultasDeAprobacion, planillaId: string): Promise<void> {
  if (!(await aprobacion.veTodosLosRecibos(planillaId))) throw new PlanillaFueraDeAlcance();
}

/** Pregunta a Contabilidad (si está activa) si la fecha admite cambios. @throws PeriodoContableCerrado */
export async function exigirPeriodoAbierto(
  periodos: PeriodosContables,
  datos: { operador: Operador; fecha: string },
): Promise<void> {
  const estado = await periodos.estadoDe(datos.operador, datos.fecha);
  if (!estado.abierta) throw new PeriodoContableCerrado(datos.fecha);
}

/**
 * Con la declaración del IGSS del mes presentada o pagada no se aprueban ni se anulan planillas de ese mes de seguridad
 * social: lo que falte va en el mes siguiente (§3.13).
 * @throws MesDeIgssPresentado
 */
export async function exigirMesDeIgssAbierto(
  aprobacion: ConsultasDeAprobacion,
  { tipo, mesDeSeguridadSocial }: { tipo: TipoDePlanilla; mesDeSeguridadSocial: string },
): Promise<void> {
  // El aguinaldo y el Bono 14 no cotizan: la declaración ya presentada no cambia.
  if (esDePrestacionAnual(tipo)) return;
  if (await aprobacion.mesDeIgssPresentado(mesDeSeguridadSocial)) throw new MesDeIgssPresentado();
}
