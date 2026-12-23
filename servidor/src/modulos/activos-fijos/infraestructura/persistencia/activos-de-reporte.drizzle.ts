import {
  and,
  asc,
  eq,
  gt,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  notExists,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type {
  CriteriosDeActivos,
  FechasDeCostos,
  FilaDeActivoParaReporte,
} from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { EstadoDeActivo } from '../../dominio/tipos-de-activo.js';
import { acumuladasAlCorte } from './acumulada-al.js';
import { activos } from './activos.tablas.js';
import { clases } from './clases.tablas.js';
import { costos } from './costos.tablas.js';
import { divisiones } from './divisiones.tablas.js';
import { enBodegaDesdeSql, ultimoTrasladoSql } from './en-bodega-desde.sql.js';
import { diaDeGuatemala as dia } from './excesos-contables.js';
import { mejoras } from './mejoras.tablas.js';
import { nombresDeUbicaciones, type NombresDeUbicaciones } from './nombres-de-ubicaciones.js';
import { UbicacionesEnEmpresas } from './ubicaciones-en-empresas.drizzle.js';

const COMODINES = /[\\%_]/g;
const contiene = (texto: string) => `%${texto.trim().replace(COMODINES, '\\$&')}%`;

/**
 * Σ de los costos del activo hasta el día de corte (sin corte, los vigentes de hoy); con `soloFiscal`, los del libro fiscal.
 * Con `del_asiento` (la cuadratura con Contabilidad) un costo de compra o manual cuenta desde el día en que se capitalizó (el de su
 * partida) y, si se anuló, hasta el día anterior a su anulación: igual que el mayor. El de una mejora (también el de
 * una línea del libro) cuenta desde la fecha de la mejora, que es la de su partida, con cualquiera de las dos fechas: así
 * una factura vieja aplicada hoy no cambia meses cerrados (CT-ORI-e). El de una división anulada no cuenta en ningún
 * corte: ni ella ni su anulación llevan partida y el activo nuevo se borra.
 * La migración `0027` de Contabilidad repite en SQL la regla de `del_asiento`: un cambio aquí se hace allá con una
 * migración nueva.
 */
function costoSql(corte: CriteriosDeActivos['corte'], soloFiscal: boolean, fechas: FechasDeCostos): SQL<string> {
  const hasta = corte?.ultimoDia;
  const delFiscal = soloFiscal ? sql`and ${costos.aplicaAlLibroFiscal}` : sql``;
  const deCompraOManual = sql`${costos.origen} in ('linea_de_compra', 'manual') and ${costos.mejoraId} is null`;
  const anuladoDespues = sql`${costos.origen} <> 'division' and ${dia(costos.anuladoEn)} > ${hasta}`;
  const fechaDeLaMejora = sql`(select ${mejoras.fecha} from ${mejoras} where ${mejoras.id} = ${costos.mejoraId})`;
  const asentado = sql`case when ${deCompraOManual} then ${dia(costos.creadoEn)}
    when ${costos.mejoraId} is not null then ${fechaDeLaMejora} else ${costos.fecha} end`;
  const delCosto = sql`case when ${costos.mejoraId} is not null then ${fechaDeLaMejora} else ${costos.fecha} end`;
  const filtro = !hasta
    ? sql`${costos.estado} = 'vigente'`
    : fechas === 'del_asiento'
      ? sql`${asentado} <= ${hasta} and (${costos.estado} = 'vigente' or (${anuladoDespues}))`
      : sql`${costos.estado} = 'vigente' and ${delCosto} <= ${hasta}`;
  return sql<string>`(select round(coalesce(sum(${costos.monto}), 0), 2)::text from ${costos}
    where ${costos.activoId} = ${activos.id} and ${filtro} ${delFiscal})`;
}

/** El primer documento del libro de compras que dio costo al activo, con su proveedor. */
const origenSql = (columna: SQL) => sql<string | null>`(select ${columna} from ${costos}
  join ${documentos} on ${documentos.id} = ${costos.documentoDeCompraId}
  where ${costos.activoId} = ${activos.id} and ${costos.estado} = 'vigente'
  order by ${costos.fecha}, ${costos.creadoEn} limit 1)`;

const documentoSql = origenSql(sql`concat_ws('-', nullif(${documentos.serie}, ''), ${documentos.numero})`);
const proveedorSql = origenSql(sql`${documentos.nombreEmisor}`);

/** Lo que el activo era el último día del corte: dado de baja, en uso o en construcción (el estado guardado es el de hoy). */
function estadoAlCorte(estado: EstadoDeActivo, ultimoDia: string): SQL | undefined {
  const vivo = or(ne(activos.estado, 'dado_de_baja'), gt(activos.fechaDeBaja, ultimoDia));
  const enUso = and(isNotNull(activos.fechaDeInicioDeUso), lte(activos.fechaDeInicioDeUso, ultimoDia));
  if (estado === 'dado_de_baja') return and(isNotNull(activos.fechaDeBaja), lte(activos.fechaDeBaja, ultimoDia));
  if (estado === 'en_uso') return and(vivo, enUso);
  return and(vivo, or(isNull(activos.fechaDeInicioDeUso), gt(activos.fechaDeInicioDeUso, ultimoDia)));
}

/** Los activos que el reporte incluye: sin corte, el estado de hoy; al corte, el que tenían ese día (las bajas posteriores siguen vivas). */
function deLaFecha({ corte, estado }: CriteriosDeActivos): SQL | undefined {
  if (!corte) return estado ? eq(activos.estado, estado) : ne(activos.estado, 'dado_de_baja');
  if (estado) return estadoAlCorte(estado, corte.ultimoDia);
  return or(ne(activos.estado, 'dado_de_baja'), gt(activos.fechaDeBaja, corte.ultimoDia));
}

/**
 * Al corte, un activo nacido de una división con fecha posterior todavía no existía. Cuenta la fecha de la división, como
 * en su costo, y no el `periodo`, que solo dice desde qué mes rigen las cuotas nuevas.
 */
function noNacioDespuesDelCorte({ corte }: CriteriosDeActivos): SQL | undefined {
  if (!corte) return undefined;
  return notExists(
    transaccionEnCurso()
      .select({ uno: sql`1` })
      .from(divisiones)
      .where(
        and(
          eq(divisiones.activoNuevoId, activos.id),
          eq(divisiones.estado, 'vigente'),
          gt(divisiones.fecha, corte.ultimoDia),
        ),
      ),
  );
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
    noNacioDespuesDelCorte(criterios),
    corte ? lte(activos.fechaDeAdquisicion, corte.ultimoDia) : undefined,
    claseId ? eq(activos.claseId, claseId) : undefined,
    localidadId ? eq(activos.localidadId, localidadId) : undefined,
    departamentoId ? eq(activos.departamentoId, departamentoId) : undefined,
    tiposDeRegistro ? inArray(activos.tipoDeRegistro, [...tiposDeRegistro]) : undefined,
    responsableDe(criterios),
  ];
}

function columnas({ corte, fechasDeCostos = 'del_costo' }: CriteriosDeActivos) {
  return {
    activo: activos,
    claseNombre: clases.nombre,
    costo: costoSql(corte, false, fechasDeCostos),
    baseFiscal: costoSql(corte, true, fechasDeCostos),
    documento: documentoSql,
    proveedor: proveedorSql,
    enBodegaDesde: enBodegaDesdeSql,
    ultimoTraslado: ultimoTrasladoSql,
  };
}

type FilaLeida = Awaited<ReturnType<typeof leerFilas>>[number];
type Acumuladas = Awaited<ReturnType<typeof acumuladasAlCorte>>;

function leerFilas(criterios: CriteriosDeActivos) {
  return transaccionEnCurso()
    .select(columnas(criterios))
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
  const { corte, fechasDeCostos } = criterios;
  const filas = await leerFilas(criterios);
  const acumuladas = await acumuladasAlCorte(corte, fechasDeCostos);
  const nombres = await nombresDeUbicaciones(
    new UbicacionesEnEmpresas(),
    filas.map((fila) => fila.activo),
  );
  return filas.map((fila) => aFilaDeReporte(fila, acumuladas, nombres));
}
