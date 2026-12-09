import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { recalcularDependientes } from '../../../dominio/calculo/recalculo.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import { ajustarLinea } from '../../../dominio/ajuste-de-linea.js';
import { proyectarMontosDeRecibo, type ReciboDto, type SolicitudDeAjuste } from '../../dto/recibo.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { exigirAlcanceCompleto, exigirMontos, type DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaParaModificar, RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

/** Qué línea de qué recibo se ajusta. */
export interface LineaPorAjustar {
  planillaId: string;
  reciboId: string;
  lineaId: string;
}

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

  /** Cambia la línea, anota quién lo hizo y deja el rastro con el antes y el después. */
  private async ajustar(
    operador: Operador,
    datos: { linea: LineaPorAjustar; solicitud: SolicitudDeAjuste; propiedades: Readonly<PropiedadesDePlanilla> },
  ): Promise<void> {
    const { linea, solicitud, propiedades } = datos;
    const { recibos, intervinientes, auditoria, calculador } = this.dependencias;
    const { lineas, trabajadorId } = await recibos.buscarConLineas(linea.planillaId, linea.reciboId);
    const antes = lineas.find(({ id }) => id === linea.lineaId);
    const nuevo = { lineaId: linea.lineaId, monto: aCentavos(solicitud.monto), motivo: solicitud.motivo };
    const entrada = await calculador.entradaDe(operador, { propiedades, trabajadorId });
    const ajuste = ajustarLinea(lineas, nuevo, (cambiadas) => recalcularDependientes(entrada, cambiadas));
    await recibos.guardarAjuste(linea.reciboId, ajuste);
    const { planillaId, reciboId, lineaId } = linea;
    await intervinientes.anotar([
      { planillaId, usuarioId: operador.usuarioId, papel: 'ajuste', referenciaId: reciboId, localidadId: null },
    ]);
    const anterior = { reciboId, lineaId, concepto: antes?.codigo };
    await auditoria.registrar({
      recurso: RECURSO_DE_PLANILLAS,
      registroId: planillaId,
      accion: 'corregir',
      anterior: { ...anterior, antes: deCentavos(antes?.monto ?? 0), despues: deCentavos(ajuste.ajustada.monto) },
      motivo: ajuste.ajustada.motivoDeAjuste,
    });
  }
}
