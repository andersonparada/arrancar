import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LibroDeExcel } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import type {
  ConsultasDeReportesDeRetenciones,
  ConsultasDeReportesDeVentas,
} from '../../puertos/puertos-de-reportes.js';
import type { LectorDeLimitesAnuales } from '../../puertos/puertos-del-libro.js';
import type { DefinicionDeReporte, SolicitudDeReporte } from './definicion-de-reporte.js';

export interface DependenciasDeReportes {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  ventas: ConsultasDeReportesDeVentas;
  retenciones: ConsultasDeReportesDeRetenciones;
  limites: LectorDeLimitesAnuales;
}

async function armar<P, A, D>(
  dependencias: DependenciasDeReportes,
  definicion: DefinicionDeReporte<P, A, D>,
  pedido: { operador: Operador; solicitud: SolicitudDeReporte },
): Promise<{ armado: A; parametros: P }> {
  const { operador, solicitud } = pedido;
  const parametros = definicion.parametros(solicitud, await dependencias.reloj.hoy(operador));
  const armado = await dependencias.unidadDeTrabajo.ejecutar(operador, () =>
    definicion.armar({ ...dependencias, operador }, parametros),
  );
  return { armado, parametros };
}

/** Un reporte de ventas con sus parámetros. */
export class ConsultarReporte<P, A, D> {
  constructor(
    private readonly dependencias: DependenciasDeReportes,
    private readonly definicion: DefinicionDeReporte<P, A, D>,
  ) {}

  async ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<D> {
    const { armado } = await armar(this.dependencias, this.definicion, { operador, solicitud });
    return this.definicion.dto(armado);
  }
}

/** El mismo reporte en un Excel de una hoja. */
export class ExportarReporte<P, A, D> {
  constructor(
    private readonly dependencias: DependenciasDeReportes & { excel: Pick<LibroDeExcel, 'escribirVarias'> },
    private readonly definicion: DefinicionDeReporte<P, A, D>,
  ) {}

  async ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<{ nombre: string; contenido: Buffer }> {
    const { armado, parametros } = await armar(this.dependencias, this.definicion, { operador, solicitud });
    const { clave, sufijoDelArchivo, hoja } = this.definicion;
    return {
      nombre: `${clave}-${sufijoDelArchivo(parametros)}.xlsx`,
      contenido: await this.dependencias.excel.escribirVarias([hoja(armado)]),
    };
  }
}
