import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { FiltrosDeDescartadas } from '../../aplicacion/dto/descartadas.dto.js';
import type { FilaDescartada } from '../../aplicacion/puertos/consultas-de-descartadas.js';
import { aFilaDescartada, columnasDeLaLinea, filtrosDelDocumento } from './columnas-de-descartadas.js';
import { descartesDeLineas } from './descartes.tablas.js';

/** Una de las dos clases de lo descartado. */
export interface FuenteDeDescartadas {
  primeras(filtros: FiltrosDeDescartadas, limite: number): Promise<FilaDescartada[]>;
  contar(filtros: FiltrosDeDescartadas): Promise<number>;
  /** Los documentos con algo descartado de esta clase, para el filtro de proveedor. */
  documentosVigentes(): SQL;
}

const condiciones = (filtros: FiltrosDeDescartadas) =>
  and(eq(descartesDeLineas.vigente, true), ...filtrosDelDocumento(filtros));

const columnas = {
  ...columnasDeLaLinea,
  lineaId: descartesDeLineas.lineaDeDocumentoId,
  documentoId: descartesDeLineas.documentoDeCompraId,
  motivo: descartesDeLineas.motivo,
  causa: descartesDeLineas.causa,
  quitoLaMarca: descartesDeLineas.quitoLaMarca,
  creadoEn: descartesDeLineas.creadoEn,
  restoId: sql<string | null>`null`,
  monto: sql<string | null>`null`,
  notaCompensada: sql<string | null>`null`,
};

export const lineasEnteras: FuenteDeDescartadas = {
  async primeras(filtros, limite) {
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(descartesDeLineas)
      .innerJoin(lineasDeDocumento, eq(lineasDeDocumento.id, descartesDeLineas.lineaDeDocumentoId))
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .innerJoin(conceptosDeGasto, eq(conceptosDeGasto.id, lineasDeDocumento.conceptoId))
      .leftJoin(usuarios, eq(usuarios.id, descartesDeLineas.creadoPor))
      .where(condiciones(filtros))
      // El mismo desempate con que se juntan las dos clases: si no, una página repetiría filas de la anterior.
      .orderBy(desc(descartesDeLineas.creadoEn), desc(descartesDeLineas.lineaDeDocumentoId))
      .limit(limite);
    return filas.map(aFilaDescartada);
  },

  async contar(filtros) {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<number>`count(*)::int` })
      .from(descartesDeLineas)
      .innerJoin(documentos, eq(documentos.id, descartesDeLineas.documentoDeCompraId))
      .where(condiciones(filtros));
    return fila!.total;
  },

  documentosVigentes: () =>
    sql`(select ${descartesDeLineas.documentoDeCompraId} from ${descartesDeLineas}
      join ${documentos} on ${documentos.id} = ${descartesDeLineas.documentoDeCompraId}
      where ${descartesDeLineas.vigente} and ${documentos.estado} = 'vigente')`,
};
