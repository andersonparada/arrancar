import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import {
  ajustarLinea,
  recalcularRecibo,
  type AjusteDeLinea,
  type LineaGuardada,
  type RecalculoDeDependientes,
  type ReciboRecalculado,
} from '../../../dominio/ajuste-de-linea.js';
import { esDePrestacionAnual } from '../../../dominio/datos-de-planilla.js';
import { exigirAjusteDentroDelPlan } from '../../../dominio/plan-del-ajuste.js';
import { proyectarMontosDeRecibo, type ReciboDto, type SolicitudDeAjuste } from '../../dto/recibo.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { ReciboConLineas } from '../../puertos/puertos-de-recibos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { exigirAlcanceCompleto, exigirMontos, type DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { exigirAjusteDeLaPrestacion } from './ajuste-de-prestacion.js';
import { planillaParaModificar, RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

/** Los recibos de la persona en la planilla y cuál de ellos se mide. */
interface RecibosDeLaPersona {
  propiedades: Readonly<PropiedadesDePlanilla>;
  suyos: ReciboConLineas[];
  posicion: number;
}

/** Qué línea de qué recibo se ajusta. */
export interface LineaPorAjustar {
  planillaId: string;
  reciboId: string;
  lineaId: string;
}

const ajusteDe = (lineaId: string, solicitud: SolicitudDeAjuste): AjusteDeLinea => {
  const { monto, motivo, peticionDePagoAnticipado } = solicitud;
  const ajuste = { lineaId, monto: aCentavos(monto), motivo };
  return peticionDePagoAnticipado === undefined ? ajuste : { ...ajuste, peticionDePagoAnticipado };
};

export class AjustarLinea {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /**
   * Cambia el monto de una línea de un recibo calculado con su motivo (origen `ajuste_manual`): recalcula las bases y los
   * totales del recibo y de la planilla, deja a quien ajustó como interviniente (S1), y queda en la auditoría como
   * `corregir` con el antes y el después.
   * @throws MontosSinPermiso, PlanillaNoCalculada, PlanillaFueraDeAlcance, LineaNoEncontrada o AjusteDeLineaInvalido.
   */
  ejecutar(
    operador: Operador,
    datos: { linea: LineaPorAjustar; solicitud: SolicitudDeAjuste; vista: VistaDeMontos },
  ): Promise<ReciboDto> {
    exigirMontos(datos.vista);
    const { unidadDeTrabajo, planillas, consultasDeRecibos } = this.dependencias;
    const { linea } = datos;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaParaModificar(planillas, linea.planillaId);
      planilla.exigirCalculada();
      await exigirAlcanceCompleto(this.dependencias.aprobacion, linea.planillaId);
      await this.ajustar(operador, { ...datos, propiedades: planilla.instantanea() });
      planilla.registrarAjuste(
        { usuarioId: operador.usuarioId, en: new Date() },
        await consultasDeRecibos.totales(linea.planillaId),
      );
      await planillas.guardar(planilla);
      const recibo = (await consultasDeRecibos.listar(linea.planillaId)).find(({ id }) => id === linea.reciboId);
      if (!recibo) throw new RecursoNoEncontrado('El recibo');
      return proyectarMontosDeRecibo(recibo, datos.vista);
    });
  }

  /**
   * Cambia la línea, vuelve a medir los recibos posteriores de la persona, anota quién lo hizo y deja el rastro con el
   * antes y el después.
   */
  private async ajustar(
    operador: Operador,
    datos: { linea: LineaPorAjustar; solicitud: SolicitudDeAjuste; propiedades: Readonly<PropiedadesDePlanilla> },
  ): Promise<void> {
    const { linea, solicitud, propiedades } = datos;
    const { recibos, intervinientes } = this.dependencias;
    const suyos = await recibos.conLineasDeLaPersona(linea.planillaId, linea.reciboId);
    const posicion = suyos.findIndex(({ reciboId }) => reciboId === linea.reciboId);
    const antes = suyos[posicion]!.lineas.find(({ id }) => id === linea.lineaId);
    const nuevo = ajusteDe(linea.lineaId, solicitud);
    await this.exigirPlan(propiedades, { antes, nuevo });
    await exigirAjusteDeLaPrestacion(this.dependencias, { propiedades, recibo: suyos[posicion]!, nuevo });
    const recalculo = await this.recalculoDe(operador, { propiedades, suyos, posicion });
    const ajuste = ajustarLinea(suyos[posicion]!.lineas, nuevo, recalculo);
    await this.guardarRecibo(operador, { planillaId: linea.planillaId, recibo: suyos[posicion]!, ajuste });
    suyos[posicion] = { ...suyos[posicion]!, lineas: ajuste.lineas };
    await this.recalcularPosteriores(operador, { propiedades, suyos, posicion });
    const { planillaId, reciboId } = linea;
    await intervinientes.anotar([
      { planillaId, usuarioId: operador.usuarioId, papel: 'ajuste', referenciaId: reciboId, localidadId: null },
    ]);
    await this.dejarRastro({ linea, antes, ajustada: ajuste.ajustada });
  }

  /** En el finiquito se pide el saldo completo: el plazo del plan es de las demás planillas. */
  private async exigirPlan(
    { tipo }: Readonly<PropiedadesDePlanilla>,
    { antes, nuevo }: { antes: LineaGuardada | undefined; nuevo: AjusteDeLinea },
  ): Promise<void> {
    if (tipo === 'finiquito' || esDePrestacionAnual(tipo) || !antes?.descuentoProgramadoId) return;
    const cuotaDelPlan = await this.dependencias.consultasDeRecibos.cuotaDelPlan(antes.descuentoProgramadoId);
    const { monto, peticionDePagoAnticipado } = nuevo;
    exigirAjusteDentroDelPlan({ cuotaDelPlan, montoActual: antes.monto, monto, peticionDePagoAnticipado });
  }

  private async dejarRastro(datos: {
    linea: LineaPorAjustar;
    antes: LineaGuardada | undefined;
    ajustada: LineaGuardada;
  }): Promise<void> {
    const { linea, antes, ajustada } = datos;
    const { planillaId, reciboId, lineaId } = linea;
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PLANILLAS,
      registroId: planillaId,
      accion: 'corregir',
      anterior: {
        reciboId,
        lineaId,
        concepto: antes?.codigo,
        antes: deCentavos(antes?.monto ?? 0),
        despues: deCentavos(ajustada.monto),
      },
      motivo: ajustada.motivoDeAjuste,
    });
  }

  /** Lo que recalcula el recibo de esa posición, con lo que tomaron los anteriores de la persona. */
  private recalculoDe(operador: Operador, datos: RecibosDeLaPersona): Promise<RecalculoDeDependientes> {
    const { propiedades, suyos, posicion } = datos;
    const { trabajadorId, relacionId } = suyos[posicion]!;
    const anteriores = suyos
      .slice(0, posicion)
      .map(({ periodoHasta, lineas }) => ({ fechaDeFin: periodoHasta, lineas }));
    const posteriores = suyos.slice(posicion + 1).map((recibo) => recibo.relacionId);
    const recibo = { trabajadorId, relacionId, anteriores, posteriores, periodoDesde: suyos[posicion]!.periodoDesde };
    return this.dependencias.calculador.recalculoDe(operador, { propiedades, recibo });
  }

  /** Los recibos que van después se miden de nuevo, en la misma transacción: ven otro saldo. */
  private async recalcularPosteriores(operador: Operador, datos: RecibosDeLaPersona): Promise<void> {
    const { suyos } = datos;
    for (let posicion = datos.posicion + 1; posicion < suyos.length; posicion++) {
      const recalculo = await this.recalculoDe(operador, { ...datos, posicion });
      const recalculado = recalcularRecibo(suyos[posicion]!.lineas, recalculo);
      const planillaId = datos.propiedades.id.valor;
      await this.guardarRecibo(operador, { planillaId, recibo: suyos[posicion]!, ajuste: recalculado });
      suyos[posicion] = { ...suyos[posicion]!, lineas: recalculado.lineas };
    }
  }

  /** El recibo ajustado se vuelve a repartir entre sus tarjetas y el destino de la persona. */
  private async guardarRecibo(
    operador: Operador,
    datos: { planillaId: string; recibo: ReciboConLineas; ajuste: ReciboRecalculado },
  ): Promise<void> {
    const { planillaId, recibo, ajuste } = datos;
    const { trabajadorId, reciboId, diasPagados, periodoDesde, periodoHasta, persona } = recibo;
    const periodo = { desde: periodoDesde, hasta: periodoHasta };
    const porRepartir = { lineas: ajuste.lineas, diasPagados, periodo, persona };
    const recibos = [{ trabajadorId, recibo: porRepartir }];
    const [reparto] = await this.dependencias.repartidor.repartir(operador, { planillaId, recibos });
    await this.dependencias.recibos.guardarAjuste(reciboId, ajuste, reparto!);
  }
}
