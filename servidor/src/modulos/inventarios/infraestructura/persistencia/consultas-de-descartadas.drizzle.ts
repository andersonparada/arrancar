import { and, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { DescartadasDto, FiltrosDeDescartadas } from '../../aplicacion/dto/descartadas.dto.js';
import type { ConsultasDeDescartadas, FilaDescartada } from '../../aplicacion/puertos/consultas-de-descartadas.js';
import { aCentavosEnteros } from '../../dominio/decimales.js';
import { descartesDeLineas } from './descartes.tablas.js';
import { costoDeLineaSql } from './sql-de-lineas-de-compra.js';

const columnas = {
  lineaId: descartesDeLineas.lineaDeDocumentoId,
  documentoId: descartesDeLineas.documentoDeCompraId,
  numeroDeLinea: lineasDeDocumento.numero,
  tipoDeDocumento: documentos.tipo,
  serie: documentos.serie,
  numero: documentos.numero,
  fechaEmision: documentos.fechaEmision,
  proveedorNombre: documentos.nombreEmisor,
  conceptoNombre: conceptosDeGasto.nombre,
  descripcion: lineasDeDocumento.descripcion,
  costo: costoDeLineaSql,
  motivo: descartesDeLineas.motivo,
  causa: descartesDeLineas.causa,
  quitoLaMarca: descartesDeLineas.quitoLaMarca,
  creadoEn: descartesDeLineas.creadoEn,
  nombres: usuarios.nombres,
  apellidos: usuarios.apellidos,
};

/** Descarte vigente de un documento vigente, más los filtros que lleguen. */
function condiciones({ desde, hasta, proveedorId }: FiltrosDeDescartadas): SQL | undefined {
  return and(
    eq(descartesDeLineas.vigente, true),
    eq(documentos.estado, 'vigente'),
    desde ? gte(documentos.fechaEmision, desde) : undefined,
    hasta ? lte(documentos.fechaEmision, hasta) : undefined,
    proveedorId ? eq(documentos.proveedorId, proveedorId) : undefined,
  );
}

export class ConsultasDeDescartadasDrizzle implements ConsultasDeDescartadas {
  async listar(filtros: FiltrosDeDescartadas): Promise<{ filas: FilaDescartada[]; total: number }> {
    const { pagina, limite } = filtros;
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(descartesDeLineas)
      .innerJoin(lineasDeDocumento, eq(lineasDeDocumento.id, descartesDeLineas.lineaDeDocumentoId))
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .innerJoin(conceptosDeGasto, eq(conceptosDeGasto.id, lineasDeDocumento.conceptoId))
      .leftJoin(usuarios, eq(usuarios.id, descartesDeLineas.creadoPor))
      .where(condiciones(filtros))
      .orderBy(desc(descartesDeLineas.creadoEn), desc(descartesDeLineas.id))
      .limit(limite)
      .offset((pagina - 1) * limite);
    return { filas: filas.map(aFila), total: await this.contar(filtros) };
  }

  private async contar(filtros: FiltrosDeDescartadas): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<number>`count(*)::int` })
      .from(descartesDeLineas)
      .innerJoin(documentos, eq(documentos.id, descartesDeLineas.documentoDeCompraId))
      .where(condiciones(filtros));
    return fila!.total;
  }

  async proveedores(): Promise<DescartadasDto['proveedores']> {
    const filas = await transaccionEnCurso()
      .selectDistinctOn([documentos.proveedorId], { id: documentos.proveedorId, nombre: documentos.nombreEmisor })
      .from(descartesDeLineas)
      .innerJoin(documentos, eq(documentos.id, descartesDeLineas.documentoDeCompraId))
      .where(and(eq(descartesDeLineas.vigente, true), eq(documentos.estado, 'vigente')))
      .orderBy(documentos.proveedorId, desc(documentos.creadoEn), desc(documentos.id));
    return filas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }
}

type FilaDeLaBase = Omit<
  FilaDescartada,
  'documento' | 'costoCentavos' | 'descartadaEn' | 'descartadaPorNombre' | 'tipoDeDocumento'
> & {
  tipoDeDocumento: string;
  serie: string | null;
  numero: string;
  costo: string;
  creadoEn: Date;
  nombres: string | null;
  apellidos: string | null;
};

function aFila({ serie, numero, costo, creadoEn, nombres, apellidos, ...fila }: FilaDeLaBase): FilaDescartada {
  return {
    ...fila,
    documento: serie ? `${serie}-${numero}` : numero,
    costoCentavos: aCentavosEnteros(costo),
    descartadaEn: creadoEn.toISOString(),
    descartadaPorNombre: nombres === null ? null : `${nombres} ${apellidos ?? ''}`.trim(),
  };
}
