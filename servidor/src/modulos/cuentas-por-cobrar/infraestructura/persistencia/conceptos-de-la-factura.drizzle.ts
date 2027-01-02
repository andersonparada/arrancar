import { and, asc, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptosDeIngreso } from '../../../libro-de-ventas/infraestructura/persistencia/conceptos-de-ingreso.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-ventas/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { LecturasDeConceptosDeLaFactura } from '../../aplicacion/puertos/puertos-de-conceptos-de-la-factura.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { productos } from './productos.tablas.js';
import { regularizaciones, regularizacionVentas } from './regularizaciones.tablas.js';

export class ConceptosDeLaFacturaDrizzle implements LecturasDeConceptosDeLaFactura {
  async lineasDeLaVenta(ventaId: string) {
    const filas = await transaccionEnCurso()
      .select()
      .from(lineasDeVenta)
      .where(eq(lineasDeVenta.ventaId, ventaId))
      .orderBy(asc(lineasDeVenta.orden));
    return filas.map((fila) => ({
      ...{ productoId: fila.productoId, descripcion: fila.descripcion, tipo: fila.tipo },
      ...{ claseFiscal: fila.claseFiscal, conceptoDeIngresoId: fila.conceptoDeIngresoId },
      totalCentavos: aCentavos(fila.total),
      esComponenteDeCombo: fila.lineaDeComboId !== null,
    }));
  }

  conceptosDeIngreso() {
    return transaccionEnCurso()
      .select({ id: conceptosDeIngreso.id, nombre: conceptosDeIngreso.nombre, tipo: conceptosDeIngreso.tipo })
      .from(conceptosDeIngreso)
      .where(and(eq(conceptosDeIngreso.activo, true), isNull(conceptosDeIngreso.claveDeSistema)))
      .orderBy(asc(conceptosDeIngreso.nombre));
  }

  async conceptosInactivos(conceptoIds: readonly string[]) {
    if (conceptoIds.length === 0) return [];
    return transaccionEnCurso()
      .select({ id: conceptosDeIngreso.id, nombre: conceptosDeIngreso.nombre })
      .from(conceptosDeIngreso)
      .where(and(inArray(conceptosDeIngreso.id, [...conceptoIds]), eq(conceptosDeIngreso.activo, false)))
      .orderBy(asc(conceptosDeIngreso.nombre));
  }

  async conceptosDeHoy(productoIds: readonly string[]) {
    const filas = await transaccionEnCurso()
      .select({ id: productos.id, conceptoId: productos.conceptoDeIngresoId })
      .from(productos)
      .where(and(inArray(productos.id, [...productoIds]), isNotNull(productos.conceptoDeIngresoId)));
    return new Map(filas.map(({ id, conceptoId }) => [id, conceptoId!]));
  }

  async deLaFacturaAnterior(ventaId: string) {
    const tx = transaccionEnCurso();
    const [anterior] = await tx
      .select({ documentoId: regularizaciones.documentoDeLibroId })
      .from(regularizacionVentas)
      .innerJoin(regularizaciones, eq(regularizaciones.id, regularizacionVentas.regularizacionId))
      .where(and(eq(regularizacionVentas.ventaId, ventaId), eq(regularizacionVentas.vigente, false)))
      .orderBy(desc(regularizaciones.anuladoEn))
      .limit(1);
    if (!anterior?.documentoId) return [];
    return tx
      .select({ id: lineasDeDocumento.conceptoDeIngresoId, tipo: lineasDeDocumento.tipo })
      .from(lineasDeDocumento)
      .where(eq(lineasDeDocumento.documentoId, anterior.documentoId));
  }
}
