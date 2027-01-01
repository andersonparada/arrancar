import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { recibosDeFactura } from '../../../libro-de-compras/infraestructura/persistencia/recibos-de-factura.tablas.js';
import type { LigaGuardada } from '../../aplicacion/puertos/ligas-por-facturar.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import { renglonesDeFacturasDeEntradas as ligados } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';

export async function renglonesDeLaLiga(ligaId: string): Promise<LigaGuardada['renglones']> {
  const filas = await transaccionEnCurso()
    .select({ ligado: ligados, entradaId: movimientos.documentoId, articuloId: movimientos.articuloId })
    .from(ligados)
    .innerJoin(movimientos, eq(movimientos.id, ligados.movimientoId))
    .where(eq(ligados.facturaDeEntradaId, ligaId))
    .orderBy(ligados.creadoEn, ligados.id);
  return filas.map(({ ligado, entradaId, articuloId }) => ({
    ...{ entradaId, articuloId, movimientoId: ligado.movimientoId, lineaId: ligado.lineaDeDocumentoId },
    cantidad: aDiezmilesimas(ligado.cantidad),
    costoRecibido: aCentavosEnteros(ligado.costoRecibido),
    costoFacturado: aCentavosEnteros(ligado.costoFacturado),
    documentoDeAjusteId: ligado.documentoDeAjusteId,
  }));
}

/** Si la factura es de uno o varios recibos. */
export async function respaldaRecibos(facturaId: string): Promise<boolean> {
  const enlaces = await transaccionEnCurso()
    .select({ id: recibosDeFactura.id })
    .from(recibosDeFactura)
    .where(eq(recibosDeFactura.facturaId, facturaId))
    .limit(1);
  return enlaces.length > 0;
}
