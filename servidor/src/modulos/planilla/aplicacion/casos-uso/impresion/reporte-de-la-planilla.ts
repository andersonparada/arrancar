import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PlanillaSinRecibos } from '../../../dominio/errores-de-planilla.js';
import { armarReporteDePlanilla } from '../../impresion/reporte-de-planilla.js';
import { hojasDelReporte } from '../../impresion/hojas-del-reporte.js';
import type { ArchivoGenerado, ReporteDePlanilla } from '../../dto/impresion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { puedeVerEmbargos, recibosParaQuienMira } from '../../dto/rotulo-de-embargos.js';
import {
  exigirMontosParaImprimir,
  planillaParaImprimir,
  type DependenciasDeImpresion,
} from './dependencias-de-impresion.js';

export interface SolicitudDeReporte {
  planillaId: string;
  vista: VistaDeMontos;
}

/** Arma el reporte de los recibos que el usuario ve. @throws MontosSinPermiso, PlanillaSinRecibos */
async function armar(
  dependencias: DependenciasDeImpresion,
  operador: Operador,
  solicitud: SolicitudDeReporte,
): Promise<ReporteDePlanilla> {
  exigirMontosParaImprimir(solicitud.vista);
  return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
    const planilla = await planillaParaImprimir(dependencias, solicitud.planillaId);
    const todos = await dependencias.impresion.recibos(solicitud.planillaId);
    if (todos.length === 0) throw new PlanillaSinRecibos();
    const recibos = recibosParaQuienMira(todos, puedeVerEmbargos(solicitud.vista));
    return armarReporteDePlanilla({ planilla, empresa: await dependencias.empresa.datos(operador), recibos });
  });
}

export class ConsultarReporteDePlanilla {
  constructor(private readonly dependencias: DependenciasDeImpresion) {}

  /** La planilla del período: recibos en filas y conceptos en columnas, con la suma de cada una. */
  ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<ReporteDePlanilla> {
    return armar(this.dependencias, operador, solicitud);
  }
}

export class ExportarReporteDePlanilla {
  constructor(private readonly dependencias: DependenciasDeImpresion) {}

  /** El mismo reporte en un Excel de dos hojas: la planilla y los datos de la empresa y del período. */
  async ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<ArchivoGenerado> {
    const reporte = await armar(this.dependencias, operador, solicitud);
    const { anio, numero } = reporte.planilla;
    return {
      nombre: `planilla-${anioConNumero(anio, numero)}.xlsx`,
      contenido: await this.dependencias.excel.escribirVarias(hojasDelReporte(reporte)),
    };
  }
}
