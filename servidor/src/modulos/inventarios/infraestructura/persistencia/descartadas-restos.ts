import { and, desc, eq, sql } from 'drizzle-orm';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { FiltrosDeDescartadas } from '../../aplicacion/dto/descartadas.dto.js';
import { aFilaDescartada, columnasDeLaLinea, filtrosDelDocumento } from './columnas-de-descartadas.js';
import type { FuenteDeDescartadas } from './descartadas-enteras.js';
import { restosDescartados } from './restos.tablas.js';

const condiciones = (filtros: FiltrosDeDescartadas) =>
  and(eq(restosDescartados.vigente, true), ...filtrosDelDocumento(filtros));

const notaCompensadaSql = sql<string | null>`(select concat_ws('-', nullif(nota.serie, ''), nota.numero)
  from ${documentos} as nota where nota.id = ${restosDescartados.documentoDeNotaId})`;

const columnas = {
  ...columnasDeLaLinea,
  lineaId: restosDescartados.lineaDeDocumentoId,
  documentoId: restosDescartados.documentoDeCompraId,
  motivo: restosDescartados.motivo,
  causa: restosDescartados.causa,
  quitoLaMarca: sql<boolean>`false`,
  creadoEn: restosDescartados.creadoEn,
  restoId: restosDescartados.id,
  monto: restosDescartados.monto,
  notaCompensada: notaCompensadaSql,
};

/** Los restos vigentes: se ven en la línea de la factura (o en la suelta), con la nota que los cubre. */
export const restosVigentes: FuenteDeDescartadas = {
  async primeras(filtros, limite) {
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(restosDescartados)
      .innerJoin(lineasDeDocumento, eq(lineasDeDocumento.id, restosDescartados.lineaDeDocumentoId))
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .innerJoin(conceptosDeGasto, eq(conceptosDeGasto.id, lineasDeDocumento.conceptoId))
      .leftJoin(usuarios, eq(usuarios.id, restosDescartados.creadoPor))
      .where(condiciones(filtros))
      .orderBy(desc(restosDescartados.creadoEn), desc(restosDescartados.id))
      .limit(limite);
    return filas.map(aFilaDescartada);
  },

  async contar(filtros) {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<number>`count(*)::int` })
      .from(restosDescartados)
      .innerJoin(documentos, eq(documentos.id, restosDescartados.documentoDeCompraId))
      .where(condiciones(filtros));
    return fila!.total;
  },

  documentosVigentes: () =>
    sql`(select ${restosDescartados.documentoDeCompraId} from ${restosDescartados}
      join ${documentos} on ${documentos.id} = ${restosDescartados.documentoDeCompraId}
      where ${restosDescartados.vigente} and ${documentos.estado} = 'vigente')`,
};
