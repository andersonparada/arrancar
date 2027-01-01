import type { CostoDeTarjeta } from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import { FiniquitoConReintegroPorPagar } from '../../../dominio/errores-de-reintegro-pendiente.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { decidirAprobacion, type HallazgosDeLosRecibos } from '../../../dominio/aprobacion-de-planilla.js';
import type { ConteoDeHallazgos } from '../../puertos/puertos-de-recibos.js';
import { pagaDias } from '../../../dominio/datos-de-planilla.js';
import type { Planilla, PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import { avisosDeSiembrasCerradas } from '../../../dominio/avisos-de-siembras-cerradas.js';
import { avisosDeRetencionesSinBeneficiario } from '../../../dominio/retenciones-sin-beneficiario.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { PlanillaAprobada } from '../../../dominio/eventos-de-planilla.js';
import { planillaParaLeerDe } from '../../calculador-de-planilla.js';
import { proyectarMontosDePlanilla, type PlanillaDto, type VistaDeMontos } from '../../dto/planilla.dto.js';
import type { SolicitudDeAprobacionDto } from '../../dto/recibo.dto.js';
import {
  exigirAlcanceCompleto,
  exigirMesDeIgssAbierto,
  exigirMontos,
  exigirPeriodoAbierto,
  type DependenciasDeCalculo,
} from './dependencias-de-calculo.js';
import { avisosDeLevantamientos } from './avisos-de-levantamiento.js';
import { exigirOriginalVigente, planillaParaModificar, RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';
import { intervencionesDeCambios } from './intervenciones-de-cambios.js';
import { cerrarLosDescuentos, exigirDescuentosAlDia, exigirDescuentosDentroDelSaldo } from './cierre-de-descuentos.js';
import { ArmadorDelEventoDeLaPlanilla } from './datos-del-evento.js';
import { exigirPrestacionCerrada } from './ajuste-de-prestacion.js';
import { exigirDiasAlDia } from './dias-al-aprobar.js';
import { exigirSinDiasComunes } from './dias-comunes-al-aprobar.js';
import { exigirJornadasRepartidas } from './jornadas-al-aprobar.js';
import { exigirAsuetoDeComisionAlDia } from './revision-de-comisiones.js';
import { exigirLaRevision } from './revision-al-aprobar.js';
import { exigirDevolucionesMedidas, exigirReintegrosConFecha } from './retenciones-al-aprobar.js';

/** Lo que los recibos piden revisar, como lo decide la aprobación. */
const hallazgosParaDecidir = (conteo: ConteoDeHallazgos): HallazgosDeLosRecibos => ({
  hayRecibosBajoElMinimo: conteo.recibosBajoElMinimo > 0,
  haySinDocumentoExcedido: conteo.recibosSinDocumentoExcedido > 0,
  hayEmbargosFijadosSobreElTope: conteo.recibosConEmbargoFijadoSobreElTope > 0,
});

export class AprobarPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /**
   * Aprueba una planilla calculada. Quien aprueba no puede ser quien la calculó ni quien intervino (S1) salvo que la
   * empresa lo permita (queda marcado en la planilla); con recibos bajo el salario mínimo, o con personas que pasaron los
   * días permitidos sin DPI, pide un motivo escrito si la empresa lo exige; y la fecha de devengo debe caer en un período
   * contable abierto. Queda en la auditoría como `autorizar` con los totales y los motivos, y publica
   * `planilla.planilla_aprobada` dentro de la misma transacción. Avisa (`retencion_sin_beneficiario`) de lo retenido sin
   * beneficiario, sin bloquear.
   * @throws EmbargoFijadoSobreElTope, MontosSinPermiso, PlanillaNoCalculada, OriginalDeLaComplementariaNoVigente, PlanillaFueraDeAlcance, MesDeIgssPresentado, PeriodoContableCerrado, PrestacionPorRecalcular, VacacionesPorRecalcular, ComplementoSinSueldoPagado, ComplementoPorRecalcular, AsuetosCambiadosDesdeElCalculo, MotivoDePrestacionDeMasRequerido,
   *   IntervinienteNoPuedeAprobar, PeriodoAnteriorAlInicio, MotivoBajoMinimoRequerido, MotivoSinDocumentoRequerido, LocalidadSinDepartamentoAlAprobar, MotivoDiasSinAnotarRequerido o MotivoSinIgssRequerido.
   */
  ejecutar(
    operador: Operador,
    datos: { planillaId: string; solicitud: SolicitudDeAprobacionDto; vista: VistaDeMontos },
  ): Promise<PlanillaDto & { advertencias: AvisoDePago[] }> {
    exigirMontos(datos.vista);
    const { unidadDeTrabajo, planillas, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaParaModificar(planillas, datos.planillaId);
      await this.exigirAprobable(operador, planilla, datos.vista);
      await this.anotarLosCambiosPosteriores(planilla.instantanea().id.valor, datos.vista);
      const decision = await this.decidir(operador, planilla.instantanea(), datos.solicitud);
      planilla.aprobar({ usuarioId: operador.usuarioId, en: new Date() }, decision);
      await planillas.guardar(planilla);
      await cerrarLosDescuentos(this.dependencias, { operador, planilla: planilla.instantanea() });
      const aprobada = await consultas.obtener(datos.planillaId);
      await auditoria.registrar({
        recurso: RECURSO_DE_PLANILLAS,
        registroId: datos.planillaId,
        accion: 'autorizar',
        anterior: aprobada,
      });
      const advertencias = await this.publicarLaAprobacion(operador, planilla, datos.vista);
      return { ...proyectarMontosDePlanilla(aprobada, datos.vista), advertencias };
    });
  }

  /** Publica `planilla.planilla_aprobada` y devuelve lo que avisa: retenciones sin beneficiario (A4), reintegros y levantamientos. */
  private async publicarLaAprobacion(
    operador: Operador,
    planilla: Planilla,
    vista: VistaDeMontos,
  ): Promise<AvisoDePago[]> {
    const armador = new ArmadorDelEventoDeLaPlanilla(this.dependencias);
    const propiedades = planilla.instantanea();
    const { datos, costoDeTarjetas } = await armador.aprobada(operador, propiedades);
    const evento = new PlanillaAprobada(datos);
    await this.dependencias.eventos.publicar([evento]);
    const enVariacion = await this.cargarElCostoEnCultivos(operador, propiedades, costoDeTarjetas);
    const reintegros = await this.avisosDeReintegros(planilla.id.valor);
    const { descuentos, reloj } = this.dependencias;
    const consulta = { planillaId: planilla.id.valor, verEmbargos: vista.verEmbargos };
    const levantamientos = await avisosDeLevantamientos(descuentos, { ...consulta, hoy: await reloj.hoy(operador) });
    return [
      ...avisosDeSiembrasCerradas(enVariacion),
      ...avisosDeRetencionesSinBeneficiario(evento.datos.lineas),
      ...reintegros,
      ...levantamientos,
    ];
  }

  /**
   * Calculada, con su original vigente (si es complementaria), con el alcance completo de quien aprueba, con lo pagado de
   * aguinaldo y Bono 14 y los descuentos al día. El candado de las personas va primero y en el mismo orden que el de todo
   * lo que mueve su dinero: persona y después descuentos.
   */
  private async exigirAprobable(operador: Operador, planilla: Planilla, vista: VistaDeMontos): Promise<void> {
    planilla.exigirCalculada();
    // Un borrador pudo crearse antes de fijar o mover el inicio de la empresa.
    await this.dependencias.desdeElInicio.exigir(operador, planilla.instantanea());
    await this.dependencias.asuetos.exigirAlDia(planilla.instantanea());
    await exigirPrestacionCerrada(this.dependencias, operador, planilla.instantanea());
    await this.dependencias.loPagado.bloquearPersonas(planilla.id.valor);
    await this.dependencias.complementosAlDia.exigir(operador, planilla.id.valor);
    await exigirOriginalVigente(this.dependencias.planillas, planilla.instantanea());
    await exigirMesDeIgssAbierto(this.dependencias.aprobacion, planilla.instantanea());
    await exigirAlcanceCompleto(this.dependencias.aprobacion, planilla.id.valor);
    await exigirAsuetoDeComisionAlDia(this.dependencias, operador, { planilla: planilla.instantanea(), vista });
    await this.dependencias.loPagado.exigirAlDia(operador, planillaParaLeerDe(planilla.instantanea()));
    // Antes que el cambio de descuentos: registrar un reintegro también los cambia y este mensaje dice qué hacer.
    await this.exigirSinReintegrosPorPagar(planilla.instantanea());
    await exigirReintegrosConFecha(this.dependencias, { planillaId: planilla.id.valor, vista });
    await exigirDevolucionesMedidas(this.dependencias, operador, planilla.id.valor);
    // El candado va antes de mirar los descuentos: quien aprueba a la vez otra planilla de los mismos espera aquí.
    await this.dependencias.descuentos.bloquearLosDeLaPlanilla(planilla.id.valor);
    await exigirDescuentosAlDia(this.dependencias, planilla.id.valor);
    await exigirDescuentosDentroDelSaldo(this.dependencias, planilla.id.valor);
  }

  /** El reintegro por pagar de un descuento vigente de la relación detiene el finiquito. */
  private async exigirSinReintegrosPorPagar({ id, tipo }: { id: { valor: string }; tipo: string }): Promise<void> {
    if (tipo !== 'finiquito') return;
    const { descuentos } = this.dependencias;
    const planillaId = id.valor;
    if (!(await descuentos.reintegrosPorPagarEnElFiniquito(planillaId))) return;
    throw new FiniquitoConReintegroPorPagar((await descuentos.personasConReintegroPorPagar(planillaId)).vigentes);
  }

  /** La mano de obra de las siembras y del trabajo común llega a Cultivos al aprobar (PL-11b). */
  private async cargarElCostoEnCultivos(
    operador: Operador,
    { id, fechaDeDevengo }: Readonly<PropiedadesDePlanilla>,
    tarjetas: CostoDeTarjeta[],
  ): Promise<string[]> {
    const { costoEnCultivos } = this.dependencias;
    if (tarjetas.length === 0 || !(await costoEnCultivos.activo(operador))) return [];
    return costoEnCultivos.asignar(operador, { planillaId: id.valor, fecha: fechaDeDevengo, tarjetas });
  }

  /** El de un descuento ya terminado solo se avisa: se puede pagar después. */
  private async avisosDeReintegros(planillaId: string): Promise<AvisoDePago[]> {
    const { terminados } = await this.dependencias.descuentos.personasConReintegroPorPagar(planillaId);
    if (terminados.length === 0) return [];
    const nombres = terminados.join(' y ');
    const detalle = `La empresa todavía le debe un reintegro a ${nombres}: páguelo junto con el finiquito o cuanto antes`;
    return [{ codigo: 'reintegro_por_pagar_de_un_descuento_terminado', detalle }];
  }

  /**
   * Lo que cambió después de calcular (cuenta, salario, altas) también cuenta (S1): quien lo hizo queda como interviniente
   * antes de decidir, de modo que no pueda aprobar el desvío que él mismo hizo.
   */
  private async anotarLosCambiosPosteriores(planillaId: string, vista: VistaDeMontos): Promise<void> {
    const { consultasDeRecibos, cambios, intervinientes, planillas } = this.dependencias;
    const planilla = (await planillaParaModificar(planillas, planillaId)).instantanea();
    const trabajadorIds = (await consultasDeRecibos.listar(planillaId)).map(({ trabajadorId }) => trabajadorId);
    const { cambios: lista } = await cambios.desdeLaUltimaAprobada(
      { planillaId, grupoDePagoId: planilla.grupoDePagoId },
      trabajadorIds,
      vista,
    );
    await intervinientes.anotar(intervencionesDeCambios(planillaId, lista));
  }

  private exigirPeriodo(operador: Operador, { fechaDeDevengo: fecha }: Readonly<PropiedadesDePlanilla>) {
    return exigirPeriodoAbierto(this.dependencias.periodos, { operador, fecha });
  }

  /** El finiquito también revisa los días: los de quien liquida. */
  private async exigirDias(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>): Promise<void> {
    const { id, tipo } = planilla;
    if (pagaDias(tipo) || tipo === 'finiquito') await exigirDiasAlDia(this.dependencias, operador, id.valor);
    await exigirSinDiasComunes(this.dependencias, planilla);
  }

  private async decidir(
    operador: Operador,
    planilla: Readonly<PropiedadesDePlanilla>,
    solicitud: SolicitudDeAprobacionDto,
  ) {
    const { motivoJornadasSinRepartir: motivo } = solicitud;
    await exigirJornadasRepartidas(this.dependencias, operador, { planilla, motivo });
    const { politicas, aprobacion } = this.dependencias;
    await this.exigirDias(operador, planilla);
    const politica = await politicas.paraAprobar(operador);
    await exigirLaRevision(this.dependencias, operador, { planilla, politica, solicitud });
    if (politica.exigirPeriodoAbierto) await this.exigirPeriodo(operador, planilla);
    const hallazgos = hallazgosParaDecidir(await aprobacion.hallazgos(planilla.id.valor));
    return decidirAprobacion(
      {
        aprobadorId: operador.usuarioId,
        calculadaPor: planilla.calculadaPor,
        intervinientes: await aprobacion.intervinientes(planilla.id.valor),
        motivoBajoMinimo: solicitud.motivoBajoMinimo ?? null,
        motivoSinDocumento: solicitud.motivoSinDocumento ?? null,
      },
      hallazgos,
      politica,
    );
  }
}
