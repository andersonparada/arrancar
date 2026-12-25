import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { NOTA_DE_COPIA, type CuerpoDeHoja } from '../../exportacion/hoja-de-reporte.js';
import type { EscritorDeHoja } from '../../puertos/puertos-de-exportacion.js';
import type { IdentidadDeLaEmpresa } from '../../puertos/puertos-de-impresion.js';

export interface DependenciasDeExportacion {
  identidad: IdentidadDeLaEmpresa;
  escritor: EscritorDeHoja;
  reloj: Reloj;
}

export interface ReporteAExportar {
  reporte: string;
  periodo: string;
  cuerpo: CuerpoDeHoja;
  notas?: string[];
  filtros?: string[];
}

/** Lo común de exportar: el nombre y el NIT de la empresa, la fecha de generación y la nota de copia. */
export class ExportadorDeReportes {
  constructor(private readonly dependencias: DependenciasDeExportacion) {}

  async escribir(operador: Operador, datos: ReporteAExportar): Promise<Buffer> {
    const { reporte, periodo, cuerpo, notas = [], filtros = [] } = datos;
    const { identidad, escritor, reloj } = this.dependencias;
    const { nombre, nit } = await identidad.datos(operador);
    return escritor.escribir({
      empresa: nombre,
      nit,
      reporte,
      periodo,
      filtros,
      generado: await reloj.hoy(operador),
      notas: [...notas, NOTA_DE_COPIA],
      ...cuerpo,
    });
  }
}
