import { and, asc, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { conversiones } from '../../../inventarios/infraestructura/persistencia/conversiones.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { combustibles } from '../../../libro-de-compras/infraestructura/persistencia/combustibles.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConceptoPedibleDto,
  NombradoDto,
  PedidoAnteriorDto,
  ProductoPedibleDto,
} from '../../aplicacion/dto/formulario.dto.js';
import type { ConsultasDeFormulario } from '../../aplicacion/puertos/consultas-de-formulario.js';
import { lineasDeOrdenes } from './lineas.tablas.js';
import { ordenes } from './ordenes.tablas.js';

const MAXIMO_DE_LINEAS_ANTERIORES = 200;

const base = alias(unidades, 'unidad_base');

/** Las que sirven para un producto: su base, sus empaques y las de la misma magnitud con factor. */
const sirveParaElProducto = or(
  eq(unidades.id, base.id),
  sql`exists (select 1 from ${conversiones} c where c.articulo_id = ${articulos.id} and c.unidad_id = ${unidades.id})`,
  and(
    eq(unidades.magnitud, base.magnitud),
    sql`${unidades.factorALaReferencia} is not null and ${base.factorALaReferencia} is not null`,
  ),
);

/** Las tablas tienen seguridad por empresa (RLS); las localidades, además, por alcance. */
export class ConsultasDeFormularioDrizzle implements ConsultasDeFormulario {
  proveedoresActivos(): Promise<NombradoDto[]> {
    return transaccionEnCurso()
      .select({ id: proveedores.id, nombre: terceros.nombreMostrar })
      .from(proveedores)
      .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
      .where(and(eq(proveedores.activo, true), eq(terceros.activo, true)))
      .orderBy(asc(terceros.nombreMostrar));
  }

  conceptosActivos(): Promise<ConceptoPedibleDto[]> {
    const { id, nombre, tipoPorOmision, esInventario, esActivoFijo } = conceptosDeGasto;
    return transaccionEnCurso()
      .select({ id, nombre, tipoPorOmision, esInventario, esActivoFijo })
      .from(conceptosDeGasto)
      .where(eq(conceptosDeGasto.activo, true))
      .orderBy(asc(conceptosDeGasto.nombre));
  }

  async productosActivos(): Promise<ProductoPedibleDto[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: articulos.id,
        nombre: articulos.nombre,
        unidadBaseId: articulos.unidadBaseId,
        unidadId: unidades.id,
        unidadNombre: unidades.nombre,
      })
      .from(articulos)
      .innerJoin(base, eq(base.id, articulos.unidadBaseId))
      .innerJoin(
        unidades,
        and(eq(unidades.empresaId, articulos.empresaId), eq(unidades.activo, true), sirveParaElProducto),
      )
      .where(eq(articulos.activo, true))
      .orderBy(asc(articulos.nombre), asc(articulos.id), sql`${unidades.id} <> ${base.id}`, asc(unidades.nombre));
    return agruparPorProducto(filas);
  }

  localidadesVisibles(): Promise<NombradoDto[]> {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre })
      .from(localidades)
      .where(eq(localidades.activo, true))
      .orderBy(asc(localidades.nombre));
  }

  departamentos(): Promise<NombradoDto[]> {
    return transaccionEnCurso()
      .select({ id: departamentos.id, nombre: departamentos.nombre })
      .from(departamentos)
      .where(eq(departamentos.activo, true))
      .orderBy(asc(departamentos.nombre));
  }

  combustiblesActivos(): Promise<NombradoDto[]> {
    return transaccionEnCurso()
      .select({ id: combustibles.id, nombre: combustibles.nombre })
      .from(combustibles)
      .where(eq(combustibles.activo, true))
      .orderBy(asc(combustibles.nombre));
  }

  async pedidosA(proveedorId: string): Promise<PedidoAnteriorDto[]> {
    const l = lineasDeOrdenes;
    return transaccionEnCurso()
      .select({
        ...{ descripcion: l.descripcion, conceptoId: l.conceptoId, tipo: l.tipo, destinoDelCosto: l.destinoDelCosto },
        ...{ articuloId: l.articuloId, unidadId: l.unidadId, unidadNombre: unidades.nombre },
        ...{ cantidad: l.cantidad, precioUnitario: l.precioUnitario, precioConIva: l.precioConIva },
        ...{ moneda: ordenes.moneda, fecha: ordenes.fecha },
      })
      .from(l)
      .innerJoin(ordenes, eq(ordenes.id, l.ordenId))
      .leftJoin(unidades, eq(unidades.id, l.unidadId))
      .where(and(eq(ordenes.proveedorId, proveedorId), inArray(ordenes.estado, ['vigente', 'cerrada'])))
      .orderBy(desc(ordenes.enviadaEn), asc(l.numero))
      .limit(MAXIMO_DE_LINEAS_ANTERIORES);
  }
}

interface FilaDeProducto extends Omit<ProductoPedibleDto, 'unidades'> {
  unidadId: string;
  unidadNombre: string;
}

function agruparPorProducto(filas: FilaDeProducto[]): ProductoPedibleDto[] {
  const productos = new Map<string, ProductoPedibleDto>();
  for (const { unidadId, unidadNombre, ...fila } of filas) {
    const producto = productos.get(fila.id) ?? { ...fila, unidades: [] };
    producto.unidades.push({ id: unidadId, nombre: unidadNombre });
    productos.set(fila.id, producto);
  }
  return [...productos.values()];
}
