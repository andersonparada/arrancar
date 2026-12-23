import { and, asc, eq, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type {
  ConsultasPorCompletar,
  CostoPorCompletar,
  DescartePorCompletar,
} from '../../aplicacion/puertos/consultas-por-completar.js';
import { activos } from './activos.tablas.js';
import { costos } from './costos.tablas.js';
import { descartesDeLineas } from './descartes.tablas.js';
import { costoDeLineaSql } from './sql-de-lineas.js';

const columnasDeDescarte = {
  descarteId: descartesDeLineas.id,
  lineaId: descartesDeLineas.lineaDeDocumentoId,
  documento: sql<string>`concat_ws('-', ${documentos.serie}, ${documentos.numero})`,
  numeroDeLinea: lineasDeDocumento.numero,
  fechaEmision: documentos.fechaEmision,
  costo: costoDeLineaSql,
  conceptoDeCompraId: lineasDeDocumento.conceptoId,
  motivo: descartesDeLineas.motivo,
  causa: descartesDeLineas.causa,
};

const columnasDeCosto = {
  costoId: costos.id,
  activoId: activos.id,
  codigoDelActivo: activos.codigo,
  fecha: costos.fecha,
  monto: costos.monto,
  claseDeCosto: costos.claseDeCosto,
  conceptoDeCompraId: lineasDeDocumento.conceptoId,
};

const descarteSinClasificar = and(
  eq(descartesDeLineas.vigente, true),
  isNull(descartesDeLineas.conceptoDeGastoId),
  sql`${descartesDeLineas.causa} is distinct from 'saldos_iniciales'`,
  eq(documentos.estado, 'vigente'),
  eq(lineasDeDocumento.esActivoFijo, true),
);

const costoSinConcepto = and(
  eq(costos.estado, 'vigente'),
  isNull(costos.conceptoDeGastoId),
  eq(activos.tipoDeRegistro, 'bien_de_control'),
  or(isNotNull(costos.contrapartida), eq(lineasDeDocumento.esActivoFijo, true)),
);

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class ConsultasPorCompletarDrizzle implements ConsultasPorCompletar {
  async descartes(): Promise<DescartePorCompletar[]> {
    const filas = await transaccionEnCurso()
      .select(columnasDeDescarte)
      .from(descartesDeLineas)
      .innerJoin(lineasDeDocumento, eq(lineasDeDocumento.id, descartesDeLineas.lineaDeDocumentoId))
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .where(descarteSinClasificar)
      .orderBy(asc(documentos.fechaEmision), asc(lineasDeDocumento.numero));
    return filas.map(({ costo, ...fila }) => ({ ...fila, costoCentavos: aCentavos(costo) }));
  }

  async costos(): Promise<CostoPorCompletar[]> {
    const filas = await transaccionEnCurso()
      .select(columnasDeCosto)
      .from(costos)
      .innerJoin(activos, eq(activos.id, costos.activoId))
      .leftJoin(lineasDeDocumento, eq(lineasDeDocumento.id, costos.lineaDeDocumentoId))
      .where(costoSinConcepto)
      .orderBy(asc(costos.fecha), asc(activos.codigo));
    return filas.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavos(monto) }));
  }
}
