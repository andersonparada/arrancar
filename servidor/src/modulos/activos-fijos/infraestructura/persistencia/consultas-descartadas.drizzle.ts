import { and, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { DescartadasDto, FiltrosDeDescartadas } from '../../aplicacion/dto/descartadas.dto.js';
import type { ConsultasDescartadas, PaginaDeDescartadas } from '../../aplicacion/puertos/consultas-descartadas.js';
import { descartesDeLineas } from './descartes.tablas.js';
import { costoFirmadoSql } from './sql-de-lineas.js';

/** Vigentes y de documentos vigentes (los anulados ya no se pueden devolver), más los filtros. */
function condiciones({ desde, hasta, proveedorId }: FiltrosDeDescartadas): SQL | undefined {
  return and(
    eq(descartesDeLineas.vigente, true),
    eq(documentos.estado, 'vigente'),
    desde ? gte(documentos.fechaEmision, desde) : undefined,
    hasta ? lte(documentos.fechaEmision, hasta) : undefined,
    proveedorId ? eq(documentos.proveedorId, proveedorId) : undefined,
  );
}

const lineaDelDescarte = eq(lineasDeDocumento.id, descartesDeLineas.lineaDeDocumentoId);
const documentoDeLaLinea = eq(documentos.id, lineasDeDocumento.documentoId);

const columnas = {
  descarteId: descartesDeLineas.id,
  lineaId: lineasDeDocumento.id,
  documentoId: documentos.id,
  serie: documentos.serie,
  numero: documentos.numero,
  numeroDeLinea: lineasDeDocumento.numero,
  tipoDeDocumento: documentos.tipo,
  fechaEmision: documentos.fechaEmision,
  proveedorNombre: documentos.nombreEmisor,
  conceptoId: lineasDeDocumento.conceptoId,
  conceptoNombre: sql<string>`(select c.nombre from ${conceptosDeGasto} c where c.id = ${lineasDeDocumento.conceptoId})`,
  descripcion: lineasDeDocumento.descripcion,
  costo: costoFirmadoSql,
  motivo: descartesDeLineas.motivo,
  causa: descartesDeLineas.causa,
  conceptoDeGastoNombre: sql<string | null>`(select g.nombre from ${conceptosDeGasto} g
    where g.id = ${descartesDeLineas.conceptoDeGastoId})`,
  descartadaPorNombre: sql<string | null>`(select trim(u.nombres || ' ' || u.apellidos) from ${usuarios} u
    where u.id = ${descartesDeLineas.creadoPor})`,
  descartadaEn: descartesDeLineas.creadoEn,
};

type Limite = { cantidad: number; salto: number };

function filasDe(donde: SQL | undefined, { cantidad, salto }: Limite) {
  return transaccionEnCurso()
    .select(columnas)
    .from(descartesDeLineas)
    .innerJoin(lineasDeDocumento, lineaDelDescarte)
    .innerJoin(documentos, documentoDeLaLinea)
    .where(donde)
    .orderBy(desc(descartesDeLineas.creadoEn), desc(descartesDeLineas.id))
    .limit(cantidad)
    .offset(salto);
}

async function cuantas(donde: SQL | undefined): Promise<number> {
  const [conteo] = await transaccionEnCurso()
    .select({ total: sql<number>`count(*)::int` })
    .from(descartesDeLineas)
    .innerJoin(lineasDeDocumento, lineaDelDescarte)
    .innerJoin(documentos, documentoDeLaLinea)
    .where(donde);
  return conteo?.total ?? 0;
}

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class ConsultasDescartadasDrizzle implements ConsultasDescartadas {
  async pagina(filtros: FiltrosDeDescartadas, limite: Limite): Promise<PaginaDeDescartadas> {
    const donde = condiciones(filtros);
    const filas = await filasDe(donde, limite);
    return {
      filas: filas.map(({ serie, numero, costo, ...fila }) => ({
        ...fila,
        documento: serie ? `${serie}-${numero}` : numero,
        costoCentavos: aCentavos(costo),
      })),
      total: await cuantas(donde),
    };
  }

  async proveedores(): Promise<DescartadasDto['proveedores']> {
    const filas = await transaccionEnCurso()
      .selectDistinctOn([documentos.proveedorId], { id: documentos.proveedorId, nombre: documentos.nombreEmisor })
      .from(descartesDeLineas)
      .innerJoin(lineasDeDocumento, lineaDelDescarte)
      .innerJoin(documentos, documentoDeLaLinea)
      .where(condiciones({}))
      .orderBy(documentos.proveedorId, desc(documentos.creadoEn), desc(documentos.id));
    return filas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }
}
