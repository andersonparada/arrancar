import { numeroConAnio, anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConstanciaSoloDeFiniquito } from '../../../dominio/errores-de-impresion.js';
import type {
  ArchivoGenerado,
  DatosDelPdfDeRecibos,
  EmisionParaImprimir,
  OrdinariaDeLaConstancia,
  PlanillaParaImprimir,
  ReciboImprimible,
} from '../../dto/impresion.dto.js';
import { ordinariaQueCubre, VERSION_ACTUAL_DEL_TEXTO } from '../../impresion/constancia-de-liquidacion.js';
import { recibosDeLaConstancia } from '../../impresion/embargos-en-la-constancia.js';
import { puedeVerEmbargos } from '../../dto/rotulo-de-embargos.js';
import { esProyectoDeImpreso } from '../../impresion/marcas-del-impreso.js';
import {
  exigirMontosParaImprimir,
  planillaParaImprimir,
  type DependenciasDeImpresion,
} from './dependencias-de-impresion.js';
import type { EmisionDeConstancia } from '../../puertos/puertos-de-impresion.js';
import { exigirImprimible, recibosPedidos, type SolicitudDeRecibosEnPdf } from './generar-recibos-en-pdf.js';

export class GenerarConstanciasDeLiquidacion {
  constructor(private readonly dependencias: DependenciasDeImpresion) {}

  /**
   * La constancia de liquidación de cada recibo de una planilla de finiquito que el usuario ve, en un PDF: el detalle de
   * cada prestación y lo que el documento no incluye, con lugar para la firma o la huella. Se dibuja al pedirla, no se guarda.
   * Una impresión cuenta solo si el PDF se generó: se genera dentro de la misma transacción que la registra, y si falla
   * (cola llena, error de pdfkit) no queda conteo, auditoría ni fecha: la siguiente sale como original.
   * Mientras la planilla no esté aprobada sale con la marca de proyecto y no deja rastro. Aprobada o pagada, cada impresión
   * queda en la auditoría (`planilla.constancias`): la primera es el original, que congela la versión del texto, y las
   * siguientes dicen «Reimpresión, copia de la constancia emitida el dd-mm-aaaa» y usan esa misma versión.
   * @throws MontosSinPermiso, ConstanciaSoloDeFiniquito, PlanillaNoImprimible, PlanillaSinRecibos, RecursoNoEncontrado
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeRecibosEnPdf): Promise<ArchivoGenerado> {
    exigirMontosParaImprimir(solicitud.vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const datos = await this.reunir(operador, solicitud);
      // El PDF se genera dentro de la transacción: si falla, la impresión no cuenta ni deja rastro (§26.2, condición b).
      const contenido = await this.dependencias.generador.generar(datos);
      const { anio, numero } = datos.planilla;
      return { nombre: `constancias-${anioConNumero(anio, numero)}.pdf`, contenido };
    });
  }

  /** Las ordinarias aprobadas o pagadas del grupo del finiquito: la que cubre la fecha de fin de cada persona pagó sus salarios. */
  private async ordinariasDelGrupo(planillaId: string): Promise<OrdinariaDeLaConstancia[]> {
    const { consultas } = this.dependencias;
    const { grupoDePagoId } = await consultas.obtener(planillaId);
    const delGrupo = await consultas.listar({ grupoDePagoId });
    return delGrupo
      .filter(({ tipo, estado }) => tipo === 'ordinaria' && (estado === 'aprobada' || estado === 'pagada'))
      .map(({ numero, anio, desde, hasta }) => ({ numero, anio, desde, hasta }));
  }

  private async reunir(operador: Operador, solicitud: SolicitudDeRecibosEnPdf): Promise<DatosDelPdfDeRecibos> {
    const { politicas, impresion, empresa, computos } = this.dependencias;
    const planilla = await planillaParaImprimir(this.dependencias, solicitud.planillaId);
    if (planilla.tipo !== 'finiquito') throw new ConstanciaSoloDeFiniquito();
    const politica = await politicas.paraImprimir(operador);
    exigirImprimible(planilla, politica);
    const conDetalle = politica.rotuloDeEmbargos === 'concepto' && puedeVerEmbargos(solicitud.vista);
    const pedidos = recibosPedidos(await impresion.recibos(solicitud.planillaId), {
      trabajadorId: solicitud.trabajadorId,
      maximo: politica.maximoPorSolicitud,
    });
    const detalle = await computos.computosDeFiniquito(solicitud.planillaId);
    const ordinarias = await this.ordinariasDelGrupo(solicitud.planillaId);
    const emisiones = await this.emitir(planilla, pedidos, ordinarias);
    const recibos = recibosDeLaConstancia(pedidos, { conDetalle, emisiones });
    return {
      empresa: await empresa.datos(operador),
      planilla,
      recibos,
      politica,
      constancia: { computos: detalle, ordinarias, emisiones },
    };
  }

  /** Cuenta la impresión de cada recibo de una planilla aprobada y la deja en la auditoría; en proyecto no registra nada. */
  private async emitir(
    planilla: PlanillaParaImprimir,
    recibos: ReciboImprimible[],
    ordinarias: readonly OrdinariaDeLaConstancia[],
  ): Promise<Record<string, EmisionParaImprimir>> {
    const emisiones: Record<string, EmisionParaImprimir> = {};
    if (esProyectoDeImpreso(planilla.estado)) return emisiones;
    for (const recibo of recibos) {
      const emision = await this.registrar(planilla, recibo, ordinarias);
      emisiones[recibo.id] = {
        version: emision.versionDelTexto,
        reimpresionDe: emision.impresiones > 1 ? emision.primeraEmision : null,
        ordinaria: emision.ordinaria,
      };
    }
    return emisiones;
  }

  /** Cuenta la impresión de un recibo y deja la entrada `imprimir` en la auditoría, sin cifras. */
  private async registrar(
    planilla: PlanillaParaImprimir,
    recibo: ReciboImprimible,
    ordinarias: readonly OrdinariaDeLaConstancia[],
  ): Promise<EmisionDeConstancia> {
    const citada = ordinariaQueCubre(ordinarias, recibo.periodoDesde);
    const cita = citada === null ? null : { numero: citada.numero, anio: citada.anio };
    const emision = await this.dependencias.emisiones.registrarImpresion(recibo.id, VERSION_ACTUAL_DEL_TEXTO, cita);
    await this.dependencias.auditoria.registrar({
      recurso: 'planilla.constancias',
      registroId: recibo.id,
      accion: 'imprimir',
      anterior: {
        planilla: numeroConAnio(planilla.numero, planilla.anio),
        recibo: recibo.numero,
        impresion: emision.impresiones,
        version: emision.versionDelTexto,
      },
    });
    return emision;
  }
}
