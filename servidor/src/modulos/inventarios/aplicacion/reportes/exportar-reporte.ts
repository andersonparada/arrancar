import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte } from './dependencias-de-reportes.js';
import type { ReporteDto } from './reporte.js';

/** Escribe un reporte armado como un archivo de Excel (una hoja, con su encabezado, sus avisos y sus firmas). */
export interface EscritorDeReporteEnExcel {
  escribir(reporte: ReporteDto): Promise<Buffer>;
}

/** El mismo reporte que se ve en pantalla, llevado a Excel: con los mismos filtros y sin lo que su lector no puede ver. */
export class ExportarReporte<Filtros> {
  constructor(
    private readonly reporte: CasoDeReporte<Filtros>,
    private readonly escritor: EscritorDeReporteEnExcel,
  ) {}

  async ejecutar(operador: Operador, filtros: Filtros, vista: VistaDelKardex): Promise<Buffer> {
    return this.escritor.escribir(await this.reporte.ejecutar(operador, filtros, { ...vista, paraExportar: true }));
  }
}
