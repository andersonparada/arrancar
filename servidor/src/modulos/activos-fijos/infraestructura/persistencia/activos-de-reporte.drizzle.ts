import { and, asc, eq, gt, ilike, inArray, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type { CriteriosDeActivos, FilaDeActivoParaReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';
import { sumarMeses } from '../../dominio/depreciacion/meses.js';
import { acumuladasAntesDe } from './acumulada-al.js';
import { activos } from './activos.tablas.js';
import { clases } from './clases.tablas.js';
import { costos } from './costos.tablas.js';
import { enBodegaDesdeSql, ultimoTrasladoSql } from './en-bodega-desde.sql.js';
import { nombresDeUbicaciones, type NombresDeUbicaciones } from './nombres-de-ubicaciones.js';
import { UbicacionesEnEmpresas } from './ubicaciones-en-empresas.drizzle.js';

const COMODINES = /[\\%_]/g;
const contiene = (texto: string) => `%${texto.trim().replace(COMODINES, '\\$&')}%`;

/** Σ de los costos vigentes del activo hasta el día de corte (sin corte, todos); con `soloFiscal`, los del libro fiscal. */
function costoSql(hasta: string | undefined, soloFiscal: boolean): SQL<string> {
  const hastaElCorte = hasta ? sql`and ${costos.fecha} <= ${hasta}` : sql``;
  const delFiscal = soloFiscal ? sql`and ${costos.aplicaAlLibroFiscal}` : sql``;
  return sql<string>`(select round(coalesce(sum(${costos.monto}), 0), 2)::text from ${costos}
    where ${costos.activoId} = ${activos.id} and ${costos.estado} = 'vigente' ${hastaElCorte} ${delFiscal})`;
}

/** El primer documento del libro de compras que dio costo al activo, con su proveedor. */
const origenSql = (columna: SQL) => sql<string | null>`(select ${columna} from ${costos}
  join ${documentos} on ${documentos.id} = ${costos.documentoDeCompraId}
  where ${costos.activoId} = ${activos.id} and ${costos.estado} = 'vigente'
  order by ${costos.fecha}, ${costos.creadoEn} limit 1)`;

const documentoSql = origenSql(sql`concat_ws('-', nullif(${documentos.serie}, ''), ${documentos.numero})`);
const proveedorSql = origenSql(sql`${documentos.nombreEmisor}`);

/** Los activos que el reporte incluye: al corte, los adquiridos y no dados de baja todavía; sin corte, los vigentes. */
function deLaFecha({ corte, estado }: CriteriosDeActivos): SQL | undefined {
  if (estado) return eq(activos.estado, estado);
  if (!corte) return ne(activos.estado, 'dado_de_baja');
  return or(ne(activos.estado, 'dado_de_baja'), gt(activos.fechaDeBaja, corte.ultimoDia));
}

function responsableDe({ responsable, responsableUsuarioId }: CriteriosDeActivos): SQL | undefined {
  const opciones = [
    responsable ? ilike(activos.responsable, contiene(responsable)) : undefined,
    responsableUsuarioId ? eq(activos.responsableUsuarioId, responsableUsuarioId) : undefined,
  ].filter((condicion): condicion is SQL => condicion !== undefined);
  return opciones.length > 0 ? or(...opciones) : undefined;
}

function condiciones(criterios: CriteriosDeActivos): (SQL | undefined)[] {
  const { corte, claseId, localidadId, departamentoId, tiposDeRegistro } = criterios;
  return [
    deLaFecha(criterios),
    corte ? lte(activos.fechaDeAdquisicion, corte.ultimoDia) : undefined,
    claseId ? eq(activos.claseId, claseId) : undefined,
    localidadId ? eq(activos.localidadId, localidadId) : undefined,
    departamentoId ? eq(activos.departamentoId, departamentoId) : undefined,
    tiposDeRegistro ? inArray(activos.tipoDeRegistro, [...tiposDeRegistro]) : undefined,
    responsableDe(criterios),
  ];
}

function columnas(hasta: string | undefined) {
  return {
    activo: activos,
    claseNombre: clases.nombre,
    costo: costoSql(hasta, false),
    baseFiscal: costoSql(hasta, true),
    documento: documentoSql,
    proveedor: proveedorSql,
    enBodegaDesde: enBodegaDesdeSql,
    ultimoTraslado: ultimoTrasladoSql,
  };
}

type FilaLeida = Awaited<ReturnType<typeof leerFilas>>[number];
type Acumuladas = Awaited<ReturnType<typeof acumuladasAntesDe>>;

function leerFilas(criterios: CriteriosDeActivos) {
  return transaccionEnCurso()
    .select(columnas(criterios.corte?.ultimoDia))
    .from(activos)
    .innerJoin(clases, eq(clases.id, activos.claseId))
    .where(and(...condiciones(criterios)))
    .orderBy(asc(activos.codigo));
}

function aFilaDeReporte(
  fila: FilaLeida,
  acumuladas: Acumuladas,
  nombres: NombresDeUbicaciones,
): FilaDeActivoParaReporte {
  const { activo } = fila;
  const acumulada = acumuladas.get(activo.id) ?? { contable: 0, fiscal: 0 };
  return {
    ...activo,
    claseNombre: fila.claseNombre,
    documentoDeOrigen: fila.documento,
    proveedor: fila.proveedor,
    localidadNombre: nombres.localidad(activo.localidadId),
    departamentoNombre: nombres.departamento(activo.departamentoId),
    valorResidualCentavos: aCentavos(activo.valorResidual ?? '0'),
    costoCentavos: aCentavos(fila.costo),
    baseFiscalCentavos: aCentavos(fila.baseFiscal),
    acumuladaContableCentavos: acumulada.contable,
    acumuladaFiscalCentavos: acumulada.fiscal,
    enBodegaDesde: fila.enBodegaDesde,
    ultimoTraslado: fila.ultimoTraslado,
  };
}

/**
 * Los activos de un reporte con el costo y lo depreciado en cada libro. Al corte (un mes cerrado) cuenta los costos
 * hasta su último día y las cuotas hasta ese mes; sin corte, todo lo vigente. Los nombres de la ubicación salen de
 * las funciones de Empresas (AF-P22 b).
 */
export async function activosParaReporte(criterios: CriteriosDeActivos): Promise<FilaDeActivoParaReporte[]> {
  const { corte } = criterios;
  const filas = await leerFilas(criterios);
  const acumuladas = await acumuladasAntesDe(corte ? sumarMeses(corte.periodo, 1) : '9999-12-01');
  const nombres = await nombresDeUbicaciones(
    new UbicacionesEnEmpresas(),
    filas.map((fila) => fila.activo),
  );
  return filas.map((fila) => aFilaDeReporte(fila, acumuladas, nombres));
}
