import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { LineaDeOrdenDto, OrdenDto, OrdenResumenDto, VersionDeOrdenDto } from '../../aplicacion/dto/orden.dto.js';
import type { ConsultasOrdenes, FiltroDeOrdenes } from '../../aplicacion/puertos/consultas-ordenes.js';
import { accionesDe } from '../../dominio/orden.js';
import { renglonDe } from '../../dominio/texto-de-la-orden.js';
import { facturadoPorLinea } from './facturado.consulta.js';
import { avanceDe, lineaConRecibido, type LineaLeida } from './avance.js';
import { lineasDeOrdenes } from './lineas.tablas.js';
import type { FilaDeOrden } from './orden.mapeador.js';
import { ordenes } from './ordenes.tablas.js';
import { recibidoPorLinea } from './recibido.consulta.js';
import { recepciones } from './recepciones.tablas.js';
import { versionesDeOrdenes } from './versiones.tablas.js';

interface LineasDeUnaOrden {
  productos: string;
  lineas: LineaDeOrdenDto[];
}

const delResumen = (orden: FilaDeOrden, proveedorNombre: string, leidas: LineasDeUnaOrden): OrdenResumenDto => ({
  productos: leidas.productos,
  avance: avanceDe(leidas.lineas),
  id: orden.id,
  numero: orden.numero,
  anioDeNumero: orden.anioDeNumero,
  estado: orden.estado,
  version: orden.version,
  proveedorId: orden.proveedorId,
  proveedorNombre,
  fecha: orden.fecha,
  fechaEsperada: orden.fechaEsperada,
  moneda: orden.moneda,
  totalConIva: orden.totalConIva,
  totalEnQuetzales: orden.totalEnQuetzales,
});

const desenlace = (usuarioId: string | null, en: Date | null, motivo: string | null) =>
  usuarioId && en && motivo ? { usuarioId, en: en.toISOString(), motivo } : null;

const delDetalle = (orden: FilaDeOrden) => ({
  revision: orden.revision,
  localidadId: orden.localidadId,
  departamentoId: orden.departamentoId,
  tipoDeCambioPactado: orden.tipoDeCambioPactado,
  tipoDeCambioOficial: orden.tipoDeCambioOficial,
  condiciones: orden.condiciones,
  observaciones: orden.observaciones,
  enviadaEn: orden.enviadaEn?.toISOString() ?? null,
  cierre: desenlace(orden.cerradaPor, orden.cerradaEn, orden.motivoDeCierre),
  anulacion: desenlace(orden.anuladaPor, orden.anuladaEn, orden.motivoDeAnulacion),
});

const conProveedor = () =>
  transaccionEnCurso()
    .select({ orden: ordenes, nombre: terceros.nombreMostrar, nit: terceros.nit })
    .from(ordenes)
    .innerJoin(proveedores, eq(proveedores.id, ordenes.proveedorId))
    .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
    .$dynamic();

const lineasDe = (ordenIds: string[]) =>
  transaccionEnCurso()
    .select({ linea: lineasDeOrdenes, unidadNombre: unidades.nombre })
    .from(lineasDeOrdenes)
    .leftJoin(unidades, eq(unidades.id, lineasDeOrdenes.unidadId))
    .where(inArray(lineasDeOrdenes.ordenId, ordenIds))
    .orderBy(asc(lineasDeOrdenes.numero));

const resumenDeProductos = (lineas: LineaLeida[]) =>
  lineas
    .map(({ linea, unidadNombre }) => renglonDe({ ...linea, unidadNombre, precioUnitario: null }, 'GTQ'))
    .join(', ');

/** Las líneas de cada orden, con lo recibido de cada una. */
async function lineasPorOrden(ordenIds: string[]): Promise<Map<string, LineasDeUnaOrden>> {
  const porOrden = new Map<string, LineaLeida[]>();
  for (const leida of ordenIds.length ? await lineasDe(ordenIds) : [])
    porOrden.set(leida.linea.ordenId, [...(porOrden.get(leida.linea.ordenId) ?? []), leida]);
  const recibido = await recibidoPorLinea(ordenIds);
  const facturado = await facturadoPorLinea(ordenIds);
  return new Map(
    [...porOrden].map(([id, leidas]) => {
      const lineas = leidas.map(({ linea, unidadNombre }) =>
        lineaConRecibido({ linea, unidadNombre }, recibido.get(linea.id) ?? 0n, facturado.get(linea.id)),
      );
      return [id, { productos: resumenDeProductos(leidas), lineas }];
    }),
  );
}

const SIN_LINEAS: LineasDeUnaOrden = { productos: '', lineas: [] };

const conRecibosVigentes = async (ordenId: string): Promise<boolean> => {
  const filas = await transaccionEnCurso()
    .select({ id: recepciones.id })
    .from(recepciones)
    .where(and(eq(recepciones.ordenId, ordenId), eq(recepciones.estado, 'vigente')))
    .limit(1);
  return filas.length > 0;
};

/** Las tablas tienen seguridad por empresa y por localidad (RLS): se ve solo lo que el usuario alcanza. */
export class ConsultasOrdenesDrizzle implements ConsultasOrdenes {
  async listar({ estado, proveedorId }: FiltroDeOrdenes): Promise<OrdenResumenDto[]> {
    const filtros: SQL[] = [];
    if (estado) filtros.push(eq(ordenes.estado, estado));
    if (proveedorId) filtros.push(eq(ordenes.proveedorId, proveedorId));
    const filas = await conProveedor()
      .where(and(...filtros))
      .orderBy(desc(ordenes.fecha), desc(sql`coalesce(${ordenes.numero}, 0)`), desc(ordenes.creadoEn), ordenes.id);
    const lineas = await lineasPorOrden(filas.map(({ orden }) => orden.id));
    return filas.map(({ orden, nombre }) => delResumen(orden, nombre, lineas.get(orden.id) ?? SIN_LINEAS));
  }

  async obtener(id: string): Promise<OrdenDto | null> {
    const [fila] = await conProveedor().where(eq(ordenes.id, id));
    if (!fila) return null;
    const leidas = (await lineasPorOrden([id])).get(id) ?? SIN_LINEAS;
    const { orden, nombre, nit } = fila;
    return {
      ...delResumen(orden, nombre, leidas),
      ...delDetalle(orden),
      proveedorNit: nit,
      acciones: accionesDe({
        ...orden,
        conRecepciones: await conRecibosVigentes(id),
        conFacturas: (await facturadoPorLinea([id])).size > 0,
      }),
      lineas: leidas.lineas,
    };
  }

  async versiones(ordenId: string): Promise<VersionDeOrdenDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(versionesDeOrdenes)
      .where(eq(versionesDeOrdenes.ordenId, ordenId))
      .orderBy(asc(versionesDeOrdenes.version));
    return filas.map(({ version, creadoEn, contenido }) => ({
      version,
      creadoEn: creadoEn.toISOString(),
      contenido,
    }));
  }
}
