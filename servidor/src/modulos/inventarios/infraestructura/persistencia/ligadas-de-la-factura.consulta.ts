import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos as documentosDelLibro } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type { LigadoDeLaFactura } from '../../aplicacion/puertos/consultas-de-recepciones.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import type { EntradaDevolvible } from '../../dominio/devolucion.js';
import type { EntradaParaRepartir } from '../../dominio/rebaja.js';
import { documentos } from './documentos.tablas.js';
import { renglonesDeFacturasDeEntradas as ligados } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** Lo ligado a una factura, por movimiento y línea: cantidad y lo que la factura cobra por ella. */
const columnas = {
  movimientoId: movimientos.id,
  articuloId: movimientos.articuloId,
  bodegaId: movimientos.bodegaId,
  loteId: movimientos.loteId,
  documentoId: movimientos.documentoId,
  lineaDeCompraId: ligados.lineaDeDocumentoId,
  fecha: movimientos.fecha,
  cantidad: sql<string>`sum(${ligados.cantidad})`,
  costo: sql<string>`sum(${ligados.costoFacturado})`,
};

const deLaFactura = (facturaId: string, movimientoIds?: readonly string[]) =>
  transaccionEnCurso()
    .select(columnas)
    .from(ligados)
    .innerJoin(movimientos, eq(movimientos.id, ligados.movimientoId))
    .where(
      and(
        eq(ligados.documentoDeCompraId, facturaId),
        eq(ligados.vigente, true),
        movimientoIds && inArray(movimientos.id, [...movimientoIds]),
      ),
    )
    .groupBy(movimientos.id, ligados.lineaDeDocumentoId)
    .orderBy(movimientos.fecha, movimientos.secuencia);

/** Las entradas por facturar ligadas a una factura, como las de una recepción: entre ellas reparte una rebaja. */
export async function ligadasParaRepartir(facturaId: string): Promise<EntradaParaRepartir[]> {
  const filas = await deLaFactura(facturaId);
  return filas.map(({ movimientoId, articuloId, fecha, cantidad, costo, lineaDeCompraId }) => ({
    ...{ movimientoId, articuloId, fecha, lineaDeCompraId },
    cantidad: aDiezmilesimas(cantidad),
    costoTotal: aCentavosEnteros(costo),
  }));
}

/** Lo ligado a la factura, por entrada y movimiento. */
export async function ligadoPorMovimiento(facturaId: string): Promise<LigadoDeLaFactura[]> {
  const filas = await deLaFactura(facturaId);
  const porMovimiento = new Map<string, LigadoDeLaFactura>();
  for (const { movimientoId, documentoId, cantidad } of filas) {
    const previa = porMovimiento.get(movimientoId)?.cantidad ?? 0n;
    porMovimiento.set(movimientoId, { movimientoId, documentoId, cantidad: previa + aDiezmilesimas(cantidad) });
  }
  return [...porMovimiento.values()];
}

/** Lo que ya se devolvió de cada movimiento con notas de crédito de esa factura. */
async function devueltoConNotas(facturaId: string, movimientoIds: readonly string[]) {
  return transaccionEnCurso()
    .select({
      origen: movimientos.movimientoDeOrigenId,
      cantidad: sql<string>`sum(-${movimientos.cantidad})`,
    })
    .from(movimientos)
    .innerJoin(documentosDelLibro, eq(documentosDelLibro.id, movimientos.documentoDeCompraId))
    .where(
      and(
        inArray(movimientos.movimientoDeOrigenId, [...movimientoIds]),
        eq(movimientos.vigente, true),
        eq(movimientos.tipo, 'salida'),
        eq(documentosDelLibro.documentoAfectadoId, facturaId),
      ),
    )
    .groupBy(movimientos.movimientoDeOrigenId);
}

/**
 * Lo ya facturado de una entrada se devuelve con nota de crédito de esa factura: solo lo ligado a ella, al costo que
 * cobró. Una entrada ligada a dos líneas de la factura sale una vez, con las dos sumadas.
 */
export async function ligadasDevolvibles(
  facturaId: string,
  movimientoIds: readonly string[],
): Promise<EntradaDevolvible[]> {
  if (movimientoIds.length === 0) return [];
  const filas = await deLaFactura(facturaId, movimientoIds);
  const devueltas = await devueltoConNotas(facturaId, movimientoIds);
  const unidas = new Map<string, EntradaDevolvible>();
  for (const fila of filas) {
    const devuelta = devueltas.find((d) => d.origen === fila.movimientoId)?.cantidad;
    unidas.set(fila.movimientoId, sumada(unidas.get(fila.movimientoId), { facturaId, fila, devuelta }));
  }
  return [...unidas.values()];
}

interface Ligada {
  facturaId: string;
  fila: Awaited<ReturnType<typeof deLaFactura>>[number];
  devuelta: string | undefined;
}

function sumada(previa: EntradaDevolvible | undefined, { facturaId, fila, devuelta }: Ligada): EntradaDevolvible {
  return {
    ...{ movimientoId: fila.movimientoId, articuloId: fila.articuloId, loteId: fila.loteId, fecha: fila.fecha },
    ...{ bodegaId: fila.bodegaId!, documentoId: fila.documentoId, lineaDeCompraId: fila.lineaDeCompraId },
    documentoDeCompraId: facturaId,
    ligada: true,
    cantidad: (previa?.cantidad ?? 0n) + aDiezmilesimas(fila.cantidad),
    costoCentavos: (previa?.costoCentavos ?? 0n) + aCentavosEnteros(fila.costo),
    devuelta: aDiezmilesimas(devuelta ?? '0'),
  };
}

/** Los números de las entradas ligadas a un documento del libro, para decir por qué no se puede anular. */
export function entradasLigadasA(documentoDeCompraId: string) {
  return transaccionEnCurso()
    .selectDistinct({ clase: documentos.clase, numero: documentos.numero })
    .from(ligados)
    .innerJoin(movimientos, eq(movimientos.id, ligados.movimientoId))
    .leftJoin(documentos, eq(documentos.id, movimientos.documentoId))
    .where(and(eq(ligados.documentoDeCompraId, documentoDeCompraId), eq(ligados.vigente, true)));
}
