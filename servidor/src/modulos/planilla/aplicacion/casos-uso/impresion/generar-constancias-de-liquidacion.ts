import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConstanciaSoloDeFiniquito } from '../../../dominio/errores-de-impresion.js';
import type { ArchivoGenerado, DatosDelPdfDeRecibos } from '../../dto/impresion.dto.js';
import {
  exigirMontosParaImprimir,
  planillaParaImprimir,
  type DependenciasDeImpresion,
} from './dependencias-de-impresion.js';
import { exigirImprimible, recibosPedidos, type SolicitudDeRecibosEnPdf } from './generar-recibos-en-pdf.js';

export class GenerarConstanciasDeLiquidacion {
  constructor(private readonly dependencias: DependenciasDeImpresion) {}

  /**
   * La constancia de liquidación de cada recibo de una planilla de finiquito que el usuario ve, en un PDF: el detalle de
   * cada prestación y lo que el documento no incluye, con lugar para la firma o la huella. Se dibuja al pedirla, no se guarda.
   * @throws MontosSinPermiso, ConstanciaSoloDeFiniquito, PlanillaNoImprimible, PlanillaSinRecibos, RecursoNoEncontrado
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeRecibosEnPdf): Promise<ArchivoGenerado> {
    exigirMontosParaImprimir(solicitud.vista);
    const datos = await this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.reunir(operador, solicitud));
    const contenido = await this.dependencias.generador.generar(datos);
    const { anio, numero } = datos.planilla;
    return { nombre: `constancias-${anio}-${numero}.pdf`, contenido };
  }

  private async reunir(operador: Operador, solicitud: SolicitudDeRecibosEnPdf): Promise<DatosDelPdfDeRecibos> {
    const { politicas, impresion, empresa, computos } = this.dependencias;
    const planilla = await planillaParaImprimir(this.dependencias, solicitud.planillaId);
    if (planilla.tipo !== 'finiquito') throw new ConstanciaSoloDeFiniquito();
    const politica = await politicas.paraImprimir(operador);
    exigirImprimible(planilla, politica);
    const recibos = recibosPedidos(await impresion.recibos(solicitud.planillaId), {
      trabajadorId: solicitud.trabajadorId,
      maximo: politica.maximoPorSolicitud,
    });
    const detalle = await computos.computosDeFiniquito(solicitud.planillaId);
    return { empresa: await empresa.datos(operador), planilla, recibos, politica, constancia: { computos: detalle } };
  }
}
