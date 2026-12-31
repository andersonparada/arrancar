import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BajaDeLaEntradaDto, LigaDeLaEntradaDto } from '../../aplicacion/dto/entrada-por-facturar.dto.js';
import { cierresDeEntradasPorFacturar as bajas } from './bajas.tablas.js';
import { facturasDeEntradas, renglonesDeFacturasDeEntradas as ligados } from './ligas.tablas.js';

const ligasDe = (movimientoIds: string[]) =>
  transaccionEnCurso()
    .select({
      ligaId: facturasDeEntradas.id,
      documentoDeCompraId: facturasDeEntradas.documentoDeCompraId,
      fecha: facturasDeEntradas.fecha,
      movimientoId: ligados.movimientoId,
      cantidad: ligados.cantidad,
      costoFacturado: ligados.costoFacturado,
    })
    .from(ligados)
    .innerJoin(facturasDeEntradas, eq(facturasDeEntradas.id, ligados.facturaDeEntradaId))
    .where(and(inArray(ligados.movimientoId, movimientoIds), eq(ligados.vigente, true)))
    .orderBy(facturasDeEntradas.creadoEn, ligados.id);

const bajasDe = (movimientoIds: string[]) =>
  transaccionEnCurso()
    .select({
      bajaId: bajas.id,
      movimientoId: bajas.movimientoId,
      cantidad: bajas.cantidad,
      claseDeBaja: bajas.claseDeBaja,
      motivo: bajas.motivo,
      soporte: bajas.soporte,
      fecha: bajas.fecha,
      monto: bajas.monto,
    })
    .from(bajas)
    .where(and(inArray(bajas.movimientoId, movimientoIds), eq(bajas.vigente, true)))
    .orderBy(bajas.creadoEn, bajas.id);

/** Lo vigente que ha salido de «por facturar» por factura o por baja. */
export async function cierresDe(
  movimientoIds: string[],
): Promise<{ ligas: LigaDeLaEntradaDto[]; bajas: BajaDeLaEntradaDto[] }> {
  if (movimientoIds.length === 0) return { ligas: [], bajas: [] };
  return { ligas: await ligasDe(movimientoIds), bajas: await bajasDe(movimientoIds) };
}
