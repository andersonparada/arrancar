import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ultimaAnulacionEnOtroMes } from '../../../../core/compartido/dominio/anulaciones-encadenadas.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { Planilla } from '../../../dominio/planilla.js';
import { PlanillaAnulada } from '../../../dominio/eventos-de-planilla.js';
import {
  OrdinariaConComplementariaPendiente,
  PlanillaAnuladaAntesQueSusPagos,
  PlanillaConPagos,
  PlanillaInvalida,
} from '../../../dominio/errores-de-planilla.js';
import { esFechaIso } from '../../../dominio/fecha-iso.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { proyectarMontosDePlanilla, type PlanillaDto, type VistaDeMontos } from '../../dto/planilla.dto.js';
import type { SolicitudDeAnulacion } from '../../dto/recibo.dto.js';
import {
  exigirAlcanceCompleto,
  exigirMesDeIgssAbierto,
  exigirPeriodoAbierto,
  type DependenciasDeCalculo,
} from './dependencias-de-calculo.js';
import { reabrirDescuentosCubiertos } from './cierre-de-descuentos.js';
import { ArmadorDelEventoDeLaPlanilla } from './datos-del-evento.js';
import { exigirFechaPosteriorALoEntregado } from './retenciones-al-aprobar.js';
import { planillaParaModificar, RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

export class AnularPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /**
   * Anula una planilla aprobada con su motivo y la fecha contable de la anulación (hoy si falta): sus recibos dejan de
   * valer, sus novedades quedan libres para otra planilla y se publica `planilla.planilla_anulada` con la reversa. Una
   * planilla en borrador o calculada se descarta, no se anula. La anulación queda en la auditoría con la planilla como
   * estaba. Avisa, sin impedirlo, si una planilla de vacaciones completó un séptimo suyo. Con Contabilidad activa, la fecha debe caer en un período abierto. Si un pago suyo se anuló en otro mes que
   * el del pago, la fecha no puede ser anterior a esa anulación.
   * @throws PlanillaInvalida si falta el motivo o la fecha no es válida.
   * @throws OrdinariaConComplementariaPendiente si tiene una complementaria en borrador o calculada.
   * @throws SeptimoYaRestado si es de vacaciones y otra vigente ya restó su séptimo.
   * @throws SeptimoCompletadoEnComplementaria si su complementaria vigente completó el séptimo de un goce o de una falta.
   * @throws PlanillaNoAprobada, MesDeIgssPresentado, PlanillaConPagos, PlanillaAnuladaAntesQueSusPagos,
   *   PagoYaRestadoPorOtraPlanilla, PlanillaFueraDeAlcance o PeriodoContableCerrado.
   */
  ejecutar(
    operador: Operador,
    datos: { planillaId: string; solicitud: SolicitudDeAnulacion; vista: VistaDeMontos },
  ): Promise<PlanillaDto & { advertencias: AvisoDePago[] }> {
    const motivo = motivoValido(datos.solicitud.motivo);
    if (motivo === null) throw new PlanillaInvalida('Escriba el motivo de la anulación (de 10 a 300 caracteres).');
    const { unidadDeTrabajo, planillas, consultas, reloj, recibos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await this.planillaConSusPersonas(datos.planillaId);
      if (await consultas.hayComplementariaPendiente(datos.planillaId)) throw new OrdinariaConComplementariaPendiente();
      const antes = await consultas.obtener(datos.planillaId);
      const fecha = datos.solicitud.fecha ?? (await reloj.hoy(operador));
      if (!esFechaIso(fecha)) throw new PlanillaInvalida('La fecha de anulación debe ser AAAA-MM-DD.');
      await exigirMesDeIgssAbierto(this.dependencias.aprobacion, planilla.instantanea().mesDeSeguridadSocial);
      planilla.anular({ usuarioId: operador.usuarioId, en: new Date() }, { fecha, motivo });
      await exigirAlcanceCompleto(this.dependencias.aprobacion, datos.planillaId);
      await this.exigirPagosDeshechos(datos.planillaId, fecha);
      await this.exigirPeriodo(operador, fecha);
      await planillas.guardar(planilla);
      await recibos.invalidar(datos.planillaId);
      await reabrirDescuentosCubiertos(this.dependencias, datos.planillaId);
      await this.dejarRastro(operador, { planilla, antes, fecha, motivo });
      return this.respuesta(datos.planillaId, datos.vista);
    });
  }

  private async respuesta(planillaId: string, vista: VistaDeMontos) {
    const { consultas, loPagado } = this.dependencias;
    const anulada = proyectarMontosDePlanilla(await consultas.obtener(planillaId), vista);
    return { ...anulada, advertencias: await loPagado.avisosAlAnular(planillaId) };
  }

  /** Con el mismo candado de personas de aprobar: la aprobación de otra planilla suya espera a esta, y al revés. */
  private async planillaConSusPersonas(planillaId: string): Promise<Planilla> {
    const planilla = await planillaParaModificar(this.dependencias.planillas, planillaId);
    await this.dependencias.loPagado.bloquearPersonas(planillaId);
    return planilla;
  }

  /** Sin que otra planilla haya restado ya lo que esta paga, sin pagos vigentes, sin fecha anterior a la anulación de los de otro mes, ni a la de lo entregado a terceros. */
  private async exigirPagosDeshechos(planillaId: string, fecha: string): Promise<void> {
    const { aprobacion, loPagado } = this.dependencias;
    await loPagado.exigirNadieLoResto(planillaId);
    if (await aprobacion.tienePagosVigentes(planillaId)) throw new PlanillaConPagos();
    const ultima = ultimaAnulacionEnOtroMes(await aprobacion.pagosAnulados(planillaId));
    if (ultima !== null && fecha < ultima) throw new PlanillaAnuladaAntesQueSusPagos(ultima);
    await exigirFechaPosteriorALoEntregado(this.dependencias, { planillaId, fecha });
  }

  /** La auditoría con la planilla como estaba y el evento con la reversa, en la misma transacción. */
  private async dejarRastro(
    operador: Operador,
    datos: { planilla: Planilla; antes: PlanillaDto; fecha: string; motivo: string },
  ): Promise<void> {
    const { auditoria, eventos } = this.dependencias;
    const { planilla, antes, fecha, motivo } = datos;
    const registroId = planilla.id.valor;
    await auditoria.registrar({ recurso: RECURSO_DE_PLANILLAS, registroId, accion: 'anular', anterior: antes, motivo });
    const evento = await new ArmadorDelEventoDeLaPlanilla(this.dependencias).anulada(
      operador,
      planilla.instantanea(),
      fecha,
    );
    await eventos.publicar([new PlanillaAnulada(evento)]);
    const { costoEnCultivos } = this.dependencias;
    if (await costoEnCultivos.activo(operador))
      await costoEnCultivos.anular(operador, { planillaId: registroId, fecha });
  }

  private async exigirPeriodo(operador: Operador, fecha: string): Promise<void> {
    const { politicas, periodos } = this.dependencias;
    if ((await politicas.paraAprobar(operador)).exigirPeriodoAbierto) {
      await exigirPeriodoAbierto(periodos, { operador, fecha });
    }
  }
}
