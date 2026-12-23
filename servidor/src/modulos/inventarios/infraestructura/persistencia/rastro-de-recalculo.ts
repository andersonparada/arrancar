import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NuevoRecalculo } from '../../aplicacion/puertos/almacen-del-kardex.js';
import { deCentavosEnteros } from '../../dominio/decimales.js';
import { recalculos } from './recalculos.tablas.js';

/** El rastro de un recálculo (§5.14). @returns su id. */
export async function agregarRastroDeRecalculo(recalculo: NuevoRecalculo): Promise<string> {
  const [fila] = await transaccionEnCurso()
    .insert(recalculos)
    .values({
      empresaId: deLaTransaccion.empresa(),
      articuloId: recalculo.articuloId,
      desdeFecha: recalculo.desdeFecha,
      documentoCausaId: recalculo.documentoCausaId,
      metodoDeCosteoId: recalculo.metodoDeCosteoId ?? null,
      causa: recalculo.causa,
      salidasAfectadas: recalculo.salidasAfectadas,
      diferenciaDeCosto: deCentavosEnteros(recalculo.diferenciaDeCosto),
      repartosAfectados: recalculo.repartosAfectados ?? 0,
      diferenciaAResultados: deCentavosEnteros(recalculo.diferenciaAResultados ?? 0n),
    })
    .returning({ id: recalculos.id });
  return fila!.id;
}
