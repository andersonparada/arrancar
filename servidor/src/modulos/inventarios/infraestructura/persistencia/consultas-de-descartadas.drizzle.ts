import { desc, inArray, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type { DescartadasDto, FiltrosDeDescartadas } from '../../aplicacion/dto/descartadas.dto.js';
import type { ConsultasDeDescartadas, FilaDescartada } from '../../aplicacion/puertos/consultas-de-descartadas.js';
import { lineasEnteras, type FuenteDeDescartadas } from './descartadas-enteras.js';
import { restosVigentes } from './descartadas-restos.js';

const FUENTES: readonly FuenteDeDescartadas[] = [lineasEnteras, restosVigentes];

const masReciente = (a: FilaDescartada, b: FilaDescartada) =>
  b.descartadaEn.localeCompare(a.descartadaEn) || (b.restoId ?? b.lineaId).localeCompare(a.restoId ?? a.lineaId);

/**
 * Lo descartado son líneas enteras y restos, de dos tablas: de cada una se traen las primeras filas hasta la página
 * pedida, se juntan por fecha y se corta la página.
 */
export class ConsultasDeDescartadasDrizzle implements ConsultasDeDescartadas {
  async listar(filtros: FiltrosDeDescartadas): Promise<{ filas: FilaDescartada[]; total: number }> {
    const { pagina, limite } = filtros;
    const filas: FilaDescartada[] = [];
    let total = 0;
    for (const fuente of FUENTES) {
      filas.push(...(await fuente.primeras(filtros, pagina * limite)));
      total += await fuente.contar(filtros);
    }
    return { filas: filas.sort(masReciente).slice((pagina - 1) * limite, pagina * limite), total };
  }

  async proveedores(): Promise<DescartadasDto['proveedores']> {
    const filas = await transaccionEnCurso()
      .selectDistinctOn([documentos.proveedorId], { id: documentos.proveedorId, nombre: documentos.nombreEmisor })
      .from(documentos)
      .where(or(...FUENTES.map((fuente) => inArray(documentos.id, fuente.documentosVigentes()))))
      .orderBy(documentos.proveedorId, desc(documentos.creadoEn), desc(documentos.id));
    return filas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }
}
