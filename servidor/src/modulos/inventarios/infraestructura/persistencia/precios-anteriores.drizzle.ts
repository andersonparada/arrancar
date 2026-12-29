import { and, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos as delLibro } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  PrecioAnterior,
  PreciosAnteriores,
  ProveedoresDeInventarios,
} from '../../aplicacion/puertos/entradas-por-facturar.js';
import { aMillonesimas } from '../../dominio/decimales.js';
import { documentos } from './documentos.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { saldosDeArticulos } from './saldos-de-articulos.tablas.js';

/** Con alias: la tabla del libro se llama igual que la de Inventarios. */
const documentosDeCompra = alias(delLibro, 'documentos_de_compra');

/** El costo unitario de la compra más reciente de cada artículo, con factura o sin ella. */
function ultimasCompras(articuloIds: string[], condicion?: SQL) {
  return transaccionEnCurso()
    .selectDistinctOn([movimientos.articuloId], {
      articuloId: movimientos.articuloId,
      costoUnitario: movimientos.costoUnitario,
    })
    .from(movimientos)
    .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
    .leftJoin(documentosDeCompra, eq(documentosDeCompra.id, documentos.documentoDeCompraId))
    .where(
      and(
        inArray(movimientos.articuloId, articuloIds),
        inArray(documentos.clase, ['recepcion_de_compra', 'entrada_por_facturar']),
        eq(documentos.estado, 'vigente'),
        eq(movimientos.vigente, true),
        condicion,
      ),
    )
    .orderBy(movimientos.articuloId, desc(movimientos.fecha), desc(movimientos.secuencia));
}

const promedios = (articuloIds: string[]) =>
  transaccionEnCurso()
    .select({
      articuloId: saldosDeArticulos.articuloId,
      costoUnitario: sql<string>`(${saldosDeArticulos.valor} / ${saldosDeArticulos.cantidad})::numeric(15,6)`,
    })
    .from(saldosDeArticulos)
    .where(and(inArray(saldosDeArticulos.articuloId, articuloIds), sql`${saldosDeArticulos.cantidad} > 0`));

/** Lo que se propone cuando el vale no trae precio: la última compra a ese proveedor, la última o el promedio (§3). */
export class PreciosAnterioresDrizzle implements PreciosAnteriores {
  async de(articuloIds: readonly string[], proveedorId: string): Promise<Map<string, PrecioAnterior>> {
    const precios = new Map<string, PrecioAnterior>();
    if (articuloIds.length === 0) return precios;
    const ids = [...articuloIds];
    const delProveedor = sql`coalesce(${documentos.proveedorId}, ${documentosDeCompra.proveedorId}) = ${proveedorId}`;
    const fuentes = [
      { origen: 'ultima_compra' as const, filas: await ultimasCompras(ids, delProveedor) },
      { origen: 'ultima_compra' as const, filas: await ultimasCompras(ids) },
      { origen: 'promedio' as const, filas: await promedios(ids) },
    ];
    for (const { origen, filas } of fuentes) {
      for (const { articuloId, costoUnitario } of filas) {
        if (!precios.has(articuloId)) precios.set(articuloId, { origen, costoUnitario: aMillonesimas(costoUnitario) });
      }
    }
    return precios;
  }
}

export class ProveedoresDeInventariosDrizzle implements ProveedoresDeInventarios {
  async buscar(proveedorId: string) {
    const [fila] = await transaccionEnCurso()
      .select({
        nombre: terceros.nombreMostrar,
        activo: sql<boolean>`${proveedores.activo} and ${terceros.activo}`,
        esPersonaIndividual: sql<boolean>`${terceros.tipo} = 'individual'`,
      })
      .from(proveedores)
      .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
      .where(eq(proveedores.id, proveedorId));
    return fila ?? null;
  }
}
