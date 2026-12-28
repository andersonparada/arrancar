import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { AnulacionDeRegistro } from '../../../dominio/anulacion-de-registro.js';
import type { Lote } from '../../../dominio/lote.js';
import type { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import { exigirTrasladoCompleto } from '../../../dominio/pares-de-movimientos.js';
import type { Traslado } from '../../../dominio/traslado.js';
import { exigirSinRegistrosEnElDestino, exigirUltimoDelLote } from '../../../dominio/traslados-de-lote.js';
import { auditarInstalacionQueSeDeja } from './instalacion-que-se-deja.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import { vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import { exigirQueSePuedanAnular } from '../movimientos-de-lote/revision-de-anulacion.js';
import type { DependenciasDeTraslados } from './dependencias-de-traslados.js';

/** El lote que viajó completo (salida y entrada son suyas), si lo hubo. `filas` son todas las del traslado. */
async function loteQueViajo(
  { libro, lotes, registros }: DependenciasDeTraslados,
  traslado: Traslado,
  filas: MovimientoDeLote[],
): Promise<Lote | null> {
  const loteIds = [...new Set(filas.map((m) => m.instantanea().loteId))].sort();
  await libro.bloquear(loteIds);
  const [primero, ...otros] = await unoPorUno(loteIds, (id) => loteExistente(lotes, id));
  [primero!, ...otros].forEach((lote) => lote.exigirAbierto());
  if (otros.length > 0) return null;
  const { id, fecha, localidadDeDestinoId: destino } = traslado.instantanea();
  const anotado = vigentes(await libro.delLote(primero!.id.valor));
  exigirUltimoDelLote(anotado, { trasladoId: id.valor, fecha, destino });
  const diarios = (await registros.delLote(primero!.id.valor)).map((r) => r.instantanea());
  exigirSinRegistrosEnElDestino(diarios, { fecha, destino });
  return primero!;
}

/**
 * Deshace lo que el traslado movió en el libro de los lotes; si el lote viajó completo, lo regresa a su finca.
 * @returns falso si el traslado no movió cabezas (es de animales).
 * @throws LoteFueraDeLaVista si no se ven todas sus filas.
 * @throws LoteCerrado, TrasladoNoEsElUltimo, AnteriorAUnTraslado, SaldoDeLoteInsuficiente o AnulacionSinRetiro.
 */
export async function anularCabezasDelTraslado(
  dependencias: DependenciasDeTraslados,
  traslado: Traslado,
  anulacion: AnulacionDeRegistro,
): Promise<boolean> {
  const { libro, lotes, retiros } = dependencias;
  const filas = await libro.delTraslado(traslado.id.valor);
  if (filas.length === 0) return false;
  exigirTrasladoCompleto(
    filas.map((m) => m.instantanea()),
    traslado.instantanea().cabezas,
  );
  const lote = await loteQueViajo(dependencias, traslado, filas);
  await exigirQueSePuedanAnular({ movimientos: libro, retiros }, filas);
  filas.forEach((fila) => fila.anular(anulacion));
  await libro.guardarAnulacion(filas);
  if (lote) {
    await auditarInstalacionQueSeDeja(dependencias, traslado, lote);
    lote.cambiarDeFinca(traslado.instantanea().localidadDeOrigenId);
    await lotes.guardar(lote);
  }
  return true;
}
