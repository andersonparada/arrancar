import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esDePrestacionAnual } from '../../../dominio/datos-de-planilla.js';
import { DemasiadosRecibosParaElPdf, PlanillaNoImprimible } from '../../../dominio/errores-de-impresion.js';
import { PlanillaSinRecibos } from '../../../dominio/errores-de-planilla.js';
import type {
  ArchivoGenerado,
  DatosDelPdfDeRecibos,
  PlanillaParaImprimir,
  PoliticaDeImpresion,
  ReciboImprimible,
} from '../../dto/impresion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { puedeVerEmbargos, recibosParaQuienMira } from '../../dto/rotulo-de-embargos.js';
import {
  exigirMontosParaImprimir,
  planillaParaImprimir,
  type DependenciasDeImpresion,
} from './dependencias-de-impresion.js';

export interface SolicitudDeRecibosEnPdf {
  planillaId: string;
  vista: VistaDeMontos;
  /** Solo los recibos de esta persona; sin él, todos los que el usuario ve. */
  trabajadorId?: string;
}

/** Una planilla anulada no se imprime; sin aprobar, solo si la empresa lo permite. */
export function exigirImprimible(planilla: PlanillaParaImprimir, politica: PoliticaDeImpresion): void {
  const { estado } = planilla;
  const sinAprobar = estado === 'borrador' || estado === 'calculada';
  if (estado === 'anulada' || (sinAprobar && !politica.permitirSinAprobar)) throw new PlanillaNoImprimible(estado);
}

/** Los recibos pedidos, sin pasarse del tope; uno solo cuando se pide por persona. */
export function recibosPedidos(
  recibos: ReciboImprimible[],
  datos: { trabajadorId?: string; maximo: number },
): ReciboImprimible[] {
  if (datos.trabajadorId !== undefined) {
    const suyos = recibos.filter((recibo) => recibo.trabajadorId === datos.trabajadorId);
    if (suyos.length === 0) throw new RecursoNoEncontrado('El recibo');
    return suyos;
  }
  if (recibos.length === 0) throw new PlanillaSinRecibos();
  if (recibos.length > datos.maximo) throw new DemasiadosRecibosParaElPdf(recibos.length, datos.maximo);
  return recibos;
}

const nombreDelArchivo = (planilla: PlanillaParaImprimir, recibos: ReciboImprimible[]): string => {
  const base = anioConNumero(planilla.anio, planilla.numero);
  const [unico] = recibos;
  return recibos.length === 1 && unico ? `recibo-${base}-${unico.numero}.pdf` : `recibos-${base}.pdf`;
};

/** Las novedades que pagan los ingresos de esos recibos. */
const novedadesDe = (recibos: ReciboImprimible[]): string[] =>
  recibos.flatMap(({ lineas }) =>
    lineas.flatMap(({ tipo, novedadId }) => (tipo === 'ingreso' && novedadId !== null ? [novedadId] : [])),
  );

export class GenerarRecibosEnPdf {
  constructor(private readonly dependencias: DependenciasDeImpresion) {}

  /**
   * Los recibos de la planilla que el usuario ve (por su localidad y su grupo) en un PDF, uno por hoja y, si la empresa lo
   * pide, con su copia. No se guarda: se dibuja al pedirlo, fuera de la transacción.
   * @throws MontosSinPermiso, PlanillaNoImprimible, PlanillaSinRecibos, DemasiadosRecibosParaElPdf, RecursoNoEncontrado
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeRecibosEnPdf): Promise<ArchivoGenerado> {
    exigirMontosParaImprimir(solicitud.vista);
    const datos = await this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.reunir(operador, solicitud));
    const contenido = await this.dependencias.generador.generar(datos);
    return { nombre: nombreDelArchivo(datos.planilla, datos.recibos), contenido };
  }

  private async reunir(operador: Operador, solicitud: SolicitudDeRecibosEnPdf): Promise<DatosDelPdfDeRecibos> {
    const { politicas, impresion, empresa } = this.dependencias;
    const planilla = await planillaParaImprimir(this.dependencias, solicitud.planillaId);
    const politica = await politicas.paraImprimir(operador);
    exigirImprimible(planilla, politica);
    const todos = await impresion.recibos(solicitud.planillaId);
    const recibos = recibosPedidos(todos, {
      trabajadorId: solicitud.trabajadorId,
      maximo: politica.maximoPorSolicitud,
    });
    const conDetalle = politica.rotuloDeEmbargos === 'concepto' && puedeVerEmbargos(solicitud.vista);
    const paraQuienMira = recibosParaQuienMira(recibos, conDetalle);
    return {
      empresa: await empresa.datos(operador),
      planilla,
      recibos: paraQuienMira,
      politica,
      detalle: await impresion.detalleDeNovedades(novedadesDe(paraQuienMira)),
      ...(esDePrestacionAnual(planilla.tipo) && {
        prestaciones: await this.dependencias.computos.computosDeFiniquito(solicitud.planillaId),
      }),
    };
  }
}
