import { and, asc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import type { FacturaLigadaDto, VentaCubiertaDto } from '../../aplicacion/dto/liga.dto.js';
import { regularizaciones, regularizacionVentas } from './regularizaciones.tablas.js';
import { ventas } from './ventas.tablas.js';

const conSuRegularizacion = and(
  eq(regularizaciones.id, regularizacionVentas.regularizacionId),
  eq(regularizaciones.empresaId, regularizacionVentas.empresaId),
);

/** La factura del Libro de ventas con la que está ligada la venta; nulo si no tiene. */
export async function facturaLigadaDe(ventaId: string): Promise<FacturaLigadaDto | null> {
  const [fila] = await transaccionEnCurso()
    .select({
      documentoId: documentos.id,
      serie: documentos.serie,
      numero: documentos.numero,
      fecha: documentos.fechaEmision,
      partidaEn: documentos.partidaEn,
      delDia: sql<boolean>`${regularizaciones.diaDeLasVentas} is not null`,
    })
    .from(regularizacionVentas)
    .innerJoin(regularizaciones, conSuRegularizacion)
    .innerJoin(documentos, eq(documentos.id, regularizaciones.documentoDeLibroId))
    .where(and(eq(regularizacionVentas.ventaId, ventaId), eq(regularizacionVentas.vigente, true)));
  return fila ?? null;
}

/** Las ventas anotadas que cubre la factura, de las que el usuario ve (cada caja ve las suyas). */
export async function ventasDeLaFactura(documentoId: string): Promise<VentaCubiertaDto[]> {
  const filas = await transaccionEnCurso()
    .select({
      ventaId: ventas.id,
      numero: ventas.numero,
      numeroImpreso: ventas.numeroImpreso,
      fecha: ventas.fechaDeEntrega,
      // Lo que cubre de ella: su neto en la factura del día.
      total: regularizacionVentas.monto,
    })
    .from(regularizacionVentas)
    .innerJoin(regularizaciones, conSuRegularizacion)
    .innerJoin(ventas, eq(ventas.id, regularizacionVentas.ventaId))
    .where(and(eq(regularizaciones.documentoDeLibroId, documentoId), eq(regularizacionVentas.vigente, true)))
    .orderBy(asc(ventas.fechaDeEntrega), asc(ventas.numero));
  return filas.map(({ numero, numeroImpreso, fecha, ...fila }) => ({
    ...fila,
    numero: numeroImpreso ?? String(numero),
    fecha: fecha!,
  }));
}
