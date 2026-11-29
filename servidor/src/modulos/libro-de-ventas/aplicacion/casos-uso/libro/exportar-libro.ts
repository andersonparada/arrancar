import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LibroDeExcel } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import { armarLibro, periodoDelLibro, type DependenciasParaArmarElLibro } from './armar-libro.js';
import { hojasDelLibro } from './hojas-del-libro.js';

interface Dependencias extends DependenciasParaArmarElLibro {
  unidadDeTrabajo: UnidadDeTrabajo;
  excel: Pick<LibroDeExcel, 'escribirVarias'>;
}

/** El libro del período en un solo Excel de tres hojas: Libro, Anexo de notas de abono y Resumen. */
export class ExportarLibro {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, periodo: string): Promise<Buffer> {
    const armado = await this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      armarLibro(this.dependencias, operador, periodoDelLibro(periodo)),
    );
    return this.dependencias.excel.escribirVarias(hojasDelLibro(armado));
  }
}
