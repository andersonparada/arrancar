import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos as documentosDelLibro } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { EntradasSinFactura } from '../../aplicacion/puertos/ligas-por-facturar.js';
import { porFacturarDe } from '../../dominio/devolucion-por-facturar.js';
import { NOMBRE_DE_CLASE } from '../../dominio/documento.js';
import { documentos } from './documentos.tablas.js';
import { renglonesSinPrecio } from './por-facturar.tablas.js';
import { RenglonesPorFacturarDrizzle } from './renglones-por-facturar.drizzle.js';

/** Las entradas vigentes de los proveedores de esas líneas, de las bodegas que ve quien pregunta. */
function entradasDelProveedorDe(lineaIds: readonly string[]) {
  const transaccion = transaccionEnCurso();
  const proveedores = transaccion
    .select({ id: documentosDelLibro.proveedorId })
    .from(lineasDeDocumento)
    .innerJoin(documentosDelLibro, eq(documentosDelLibro.id, lineasDeDocumento.documentoId))
    .where(inArray(lineasDeDocumento.id, [...lineaIds]));
  return transaccion
    .select({ id: documentos.id, numero: documentos.numero })
    .from(documentos)
    .where(
      and(
        eq(documentos.clase, 'entrada_por_facturar'),
        eq(documentos.estado, 'vigente'),
        inArray(documentos.proveedorId, proveedores),
      ),
    )
    .orderBy(documentos.numero);
}

export class EntradasSinFacturaDrizzle implements EntradasSinFactura {
  private readonly renglones = new RenglonesPorFacturarDrizzle();

  async seUsa(): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(eq(documentos.clase, 'entrada_por_facturar'))
      .limit(1);
    return filas.length > 0;
  }

  async delMismoArticulo(lineaIds: readonly string[], articuloIds: readonly string[]): Promise<string[]> {
    const pendientes: string[] = [];
    for (const { id, numero } of await entradasDelProveedorDe(lineaIds)) {
      if (await this.tienePendiente(id, new Set(articuloIds)))
        pendientes.push(`${NOMBRE_DE_CLASE.entrada_por_facturar} ${numero}`);
    }
    return pendientes;
  }

  /** Queda algo por facturar del artículo, o está anotado sin precio y todavía no entra a la bodega. */
  private async tienePendiente(entradaId: string, articulos: ReadonlySet<string>): Promise<boolean> {
    const saldos = await this.renglones.saldos(entradaId);
    if (saldos.length > 0) return saldos.some((s) => articulos.has(s.articuloId) && porFacturarDe(s) > 0n);
    const anotados = await transaccionEnCurso()
      .select({ articuloId: renglonesSinPrecio.articuloId })
      .from(renglonesSinPrecio)
      .where(eq(renglonesSinPrecio.documentoId, entradaId));
    return anotados.some((renglon) => articulos.has(renglon.articuloId));
  }
}
