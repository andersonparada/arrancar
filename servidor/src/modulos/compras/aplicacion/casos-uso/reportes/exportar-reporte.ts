import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EscritorDeReporteDeCompras, IdentidadDeLaEmpresa } from '../../puertos/reportes.js';
import type { ConsultarReporteDeCompras, PedidoDeReporte } from './consultar-reporte.js';

export interface DependenciasDeExportarReporte {
  consultar: ConsultarReporteDeCompras;
  identidad: IdentidadDeLaEmpresa;
  escritor: EscritorDeReporteDeCompras;
}

export class ExportarReporteDeCompras {
  constructor(private readonly dependencias: DependenciasDeExportarReporte) {}

  /** El mismo reporte de la pantalla, en Excel y con los mismos montos reservados. */
  async ejecutar(operador: Operador, pedido: PedidoDeReporte): Promise<Buffer> {
    const { consultar, identidad, escritor } = this.dependencias;
    const reporte = await consultar.ejecutar(operador, pedido);
    return escritor.escribir(reporte, await identidad.datos(operador));
  }
}
