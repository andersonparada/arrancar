import { and, asc, desc, eq, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { OrdenDto, OrdenResumenDto, VersionDeOrdenDto } from '../../aplicacion/dto/orden.dto.js';
import type { ConsultasOrdenes, FiltroDeOrdenes } from '../../aplicacion/puertos/consultas-ordenes.js';
import { mapeadorDeLinea } from './linea.mapeador.js';
import { lineasDeOrdenes } from './lineas.tablas.js';
import type { FilaDeOrden } from './orden.mapeador.js';
import { ordenes } from './ordenes.tablas.js';
import { versionesDeOrdenes } from './versiones.tablas.js';

const delResumen = (orden: FilaDeOrden, proveedorNombre: string): OrdenResumenDto => ({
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

/** Las tablas tienen seguridad por empresa y por localidad (RLS): se ve solo lo que el usuario alcanza. */
export class ConsultasOrdenesDrizzle implements ConsultasOrdenes {
  async listar({ estado, proveedorId }: FiltroDeOrdenes): Promise<OrdenResumenDto[]> {
    const filtros: SQL[] = [];
    if (estado) filtros.push(eq(ordenes.estado, estado));
    if (proveedorId) filtros.push(eq(ordenes.proveedorId, proveedorId));
    const filas = await conProveedor()
      .where(and(...filtros))
      .orderBy(desc(ordenes.fecha), desc(sql`coalesce(${ordenes.numero}, 0)`), desc(ordenes.creadoEn), ordenes.id);
    return filas.map(({ orden, nombre }) => delResumen(orden, nombre));
  }

  async obtener(id: string): Promise<OrdenDto | null> {
    const [fila] = await conProveedor().where(eq(ordenes.id, id));
    if (!fila) return null;
    const lineas = await transaccionEnCurso()
      .select()
      .from(lineasDeOrdenes)
      .where(eq(lineasDeOrdenes.ordenId, id))
      .orderBy(asc(lineasDeOrdenes.numero));
    const { orden, nombre, nit } = fila;
    return {
      ...delResumen(orden, nombre),
      ...delDetalle(orden),
      proveedorNit: nit,
      lineas: lineas.map(mapeadorDeLinea.aDto),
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
