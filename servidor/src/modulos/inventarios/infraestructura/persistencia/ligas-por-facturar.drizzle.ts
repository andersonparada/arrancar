import { and, eq, inArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos as documentosDelLibro } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type { EnvioDeLiga, LigaGuardada, LigasPorFacturar } from '../../aplicacion/puertos/ligas-por-facturar.js';
import { aCentavosEnteros, aDiezmilesimas, deCentavosEnteros, deDiezmilesimas } from '../../dominio/decimales.js';
import { delMismoUsuario, tomarCandadoDeLaClave } from './candado-de-la-clave.js';
import { documentos } from './documentos.tablas.js';
import { facturasDeEntradas, renglonesDeFacturasDeEntradas as ligados } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';

async function renglonesDe(ligaId: string): Promise<LigaGuardada['renglones']> {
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

export class LigasPorFacturarDrizzle implements LigasPorFacturar {
  async documento(documentoDeCompraId: string) {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(documentosDelLibro)
      .where(eq(documentosDelLibro.id, documentoDeCompraId));
    if (!fila) return null;
    return {
      ...{ id: fila.id, tipo: fila.tipo, proveedorId: fila.proveedorId, moneda: fila.moneda },
      vigente: fila.estado === 'vigente',
      fechaContable: fila.fechaRecepcion,
      etiqueta: fila.serie ? `${fila.serie}-${fila.numero}` : fila.numero,
      reciboQueRespalda: fila.respaldaDocumentoId,
    };
  }

  async rebajadaPorSuFactura({ documentoDeCompraId, renglones }: LigaGuardada): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: movimientos.id })
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(
          eq(documentos.clase, 'rebaja_de_costo'),
          eq(movimientos.vigente, true),
          eq(movimientos.documentoDeCompraId, documentoDeCompraId),
          inArray(
            movimientos.movimientoDeOrigenId,
            renglones.map((r) => r.movimientoId),
          ),
          inArray(
            movimientos.lineaDeDocumentoDeCompraId,
            renglones.map((r) => r.lineaId),
          ),
          sql`not exists (select 1 from ${ligados} where ${ligados.documentoDeAjusteId} = ${documentos.id})`,
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async entradasDe(movimientoIds: readonly string[]) {
    const filas = await transaccionEnCurso()
      .select({ movimientoId: movimientos.id, entradaId: documentos.id, fecha: documentos.fecha })
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(
          inArray(movimientos.id, [...movimientoIds]),
          eq(movimientos.vigente, true),
          eq(movimientos.tipo, 'entrada'),
          eq(documentos.clase, 'entrada_por_facturar'),
          eq(documentos.estado, 'vigente'),
        ),
      );
    return new Map(filas.map(({ movimientoId, ...entrada }) => [movimientoId, entrada]));
  }

  async creadorDe(entradaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ creadoPor: documentos.creadoPor })
      .from(documentos)
      .where(eq(documentos.id, entradaId));
    return fila?.creadoPor ?? null;
  }

  async cantidadAplicada(lineaIds: readonly string[]): Promise<Map<string, bigint>> {
    const transaccion = transaccionEnCurso();
    const recibidas = await transaccion
      .select({ lineaId: movimientos.lineaDeDocumentoDeCompraId, cantidad: sql<string>`sum(${movimientos.cantidad})` })
      .from(movimientos)
      .where(
        and(
          inArray(movimientos.lineaDeDocumentoDeCompraId, [...lineaIds]),
          eq(movimientos.vigente, true),
          eq(movimientos.tipo, 'entrada'),
        ),
      )
      .groupBy(movimientos.lineaDeDocumentoDeCompraId);
    const facturadas = await transaccion
      .select({ lineaId: ligados.lineaDeDocumentoId, cantidad: sql<string>`sum(${ligados.cantidad})` })
      .from(ligados)
      .where(and(inArray(ligados.lineaDeDocumentoId, [...lineaIds]), eq(ligados.vigente, true)))
      .groupBy(ligados.lineaDeDocumentoId);
    const total = new Map<string, bigint>();
    for (const { lineaId, cantidad } of [...recibidas, ...facturadas])
      total.set(lineaId!, (total.get(lineaId!) ?? 0n) + aDiezmilesimas(cantidad));
    return total;
  }

  async reservarClave(clave: string) {
    await tomarCandadoDeLaClave(clave);
    const [fila] = await transaccionEnCurso()
      .select()
      .from(facturasDeEntradas)
      .where(and(eq(facturasDeEntradas.claveDeIdempotencia, clave), delMismoUsuario()));
    if (!fila) return null;
    return {
      ...{ ligaId: fila.id, claveDeIdempotencia: clave, hashDelContenido: fila.hashDelContenido! },
      enBodega: aCentavosEnteros(fila.ajusteEnBodega),
      yaSalido: aCentavosEnteros(fila.ajusteYaSalido),
    };
  }

  async agregar({ renglones, ...liga }: LigaGuardada, { enBodega, yaSalido, ...envio }: EnvioDeLiga): Promise<void> {
    const empresaId = deLaTransaccion.empresa();
    const ajuste = { ajusteEnBodega: deCentavosEnteros(enBodega), ajusteYaSalido: deCentavosEnteros(yaSalido) };
    await transaccionEnCurso()
      .insert(facturasDeEntradas)
      .values({ ...liga, ...envio, ...ajuste, empresaId });
    await transaccionEnCurso()
      .insert(ligados)
      .values(
        renglones.map((renglon) => ({
          empresaId,
          facturaDeEntradaId: liga.id,
          documentoDeCompraId: liga.documentoDeCompraId,
          movimientoId: renglon.movimientoId,
          lineaDeDocumentoId: renglon.lineaId,
          cantidad: deDiezmilesimas(renglon.cantidad),
          costoRecibido: deCentavosEnteros(renglon.costoRecibido),
          costoFacturado: deCentavosEnteros(renglon.costoFacturado),
          documentoDeAjusteId: renglon.documentoDeAjusteId,
        })),
      );
  }

  async buscar(ligaId: string): Promise<LigaGuardada | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(facturasDeEntradas)
      .where(eq(facturasDeEntradas.id, ligaId))
      .for('update');
    if (!fila) return null;
    const { id, documentoDeCompraId, fecha, estado, motivoDeLaDiferencia } = fila;
    return { id, documentoDeCompraId, fecha, estado, motivoDeLaDiferencia, renglones: await renglonesDe(id) };
  }

  async deshacer(ligaId: string, { motivo, usuarioId, ahora }: Parameters<LigasPorFacturar['deshacer']>[1]) {
    await transaccionEnCurso().update(ligados).set({ vigente: false }).where(eq(ligados.facturaDeEntradaId, ligaId));
    await transaccionEnCurso()
      .update(facturasDeEntradas)
      .set({ estado: 'anulado', anuladoEn: ahora, anuladoPor: usuarioId, motivoDeAnulacion: motivo })
      .where(eq(facturasDeEntradas.id, ligaId));
  }

  async tieneLigas(entradaId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: ligados.id })
      .from(ligados)
      .innerJoin(movimientos, eq(movimientos.id, ligados.movimientoId))
      .where(and(eq(movimientos.documentoId, entradaId), eq(ligados.vigente, true)))
      .limit(1);
    return filas.length > 0;
  }

  async esDocumentoDeAjuste(documentoId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: ligados.id })
      .from(ligados)
      .where(and(eq(ligados.documentoDeAjusteId, documentoId), eq(ligados.vigente, true)))
      .limit(1);
    return filas.length > 0;
  }

  async hayNotasSobre(movimientoIds: readonly string[], facturaId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: movimientos.id })
      .from(movimientos)
      .innerJoin(documentosDelLibro, eq(documentosDelLibro.id, movimientos.documentoDeCompraId))
      .where(
        and(
          inArray(movimientos.movimientoDeOrigenId, [...movimientoIds]),
          eq(movimientos.vigente, true),
          eq(documentosDelLibro.documentoAfectadoId, facturaId),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }
}
