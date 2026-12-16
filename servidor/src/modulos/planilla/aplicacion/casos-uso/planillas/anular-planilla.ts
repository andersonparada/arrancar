import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Planilla } from '../../../dominio/planilla.js';
import { PlanillaAnulada } from '../../../dominio/eventos-de-planilla.js';
import {
  OrdinariaConComplementariaPendiente,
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
import { planillaParaModificar, RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

export class AnularPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /**
   * Anula una planilla aprobada con su motivo y la fecha contable de la anulación (hoy si falta): sus recibos dejan de
   * valer, sus novedades quedan libres para otra planilla y se publica `planilla.planilla_anulada` con la reversa. Una
   * planilla en borrador o calculada se descarta, no se anula. La anulación queda en la auditoría con la planilla como
   * estaba. Con Contabilidad activa, la fecha debe caer en un período abierto.
   * @throws PlanillaInvalida si falta el motivo o la fecha no es válida.
   * @throws OrdinariaConComplementariaPendiente si tiene una complementaria en borrador o calculada.
   * @throws PlanillaNoAprobada, MesDeIgssPresentado, PlanillaConPagos, PlanillaFueraDeAlcance o PeriodoContableCerrado.
   */
  ejecutar(
    operador: Operador,
    datos: { planillaId: string; solicitud: SolicitudDeAnulacion; vista: VistaDeMontos },
  ): Promise<PlanillaDto> {
    const motivo = motivoValido(datos.solicitud.motivo);
    if (motivo === null) throw new PlanillaInvalida('Escriba el motivo de la anulación (de 10 a 300 caracteres).');
    const { unidadDeTrabajo, planillas, consultas, reloj, recibos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaParaModificar(planillas, datos.planillaId);
      if (await consultas.hayComplementariaPendiente(datos.planillaId)) throw new OrdinariaConComplementariaPendiente();
      const antes = await consultas.obtener(datos.planillaId);
      const fecha = datos.solicitud.fecha ?? (await reloj.hoy(operador));
      if (!esFechaIso(fecha)) throw new PlanillaInvalida('La fecha de anulación debe ser AAAA-MM-DD.');
      await exigirMesDeIgssAbierto(this.dependencias.aprobacion, planilla.instantanea().mesDeSeguridadSocial);
      planilla.anular({ usuarioId: operador.usuarioId, en: new Date() }, { fecha, motivo });
      await exigirAlcanceCompleto(this.dependencias.aprobacion, datos.planillaId);
      if (await this.dependencias.aprobacion.tienePagosVigentes(datos.planillaId)) throw new PlanillaConPagos();
      await this.exigirPeriodo(operador, fecha);
      await planillas.guardar(planilla);
      await recibos.invalidar(datos.planillaId);
      await reabrirDescuentosCubiertos(this.dependencias, datos.planillaId);
      await this.dejarRastro(operador, { planilla, antes, fecha, motivo });
      return proyectarMontosDePlanilla(await consultas.obtener(datos.planillaId), datos.vista);
    });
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
  }

  private async exigirPeriodo(operador: Operador, fecha: string): Promise<void> {
    const { politicas, periodos } = this.dependencias;
    if ((await politicas.paraAprobar(operador)).exigirPeriodoAbierto) {
      await exigirPeriodoAbierto(periodos, { operador, fecha });
    }
  }
}
