import type { DatosDeBaja } from './baja.js';
import { BajaInvalida, MuerteSinCausa } from './errores-de-salidas.js';
import { exigirPositivo, exigirTextoCorto } from './reglas-de-compras-y-ventas.js';
import type { TipoDeBaja } from './tipos-de-salida.js';

/** Los tipos de baja que piden el detalle: qué pasó, o a quién se donó. */
const TIPOS_CON_DETALLE: readonly TipoDeBaja[] = ['robo', 'extravio', 'donacion'];

function exigirIdentidad(datos: DatosDeBaja): void {
  if ((datos.animalId === null) === (datos.loteId === null))
    throw new BajaInvalida('La baja es de un animal o de un lote, no de los dos ni de ninguno.');
  if (datos.animalId !== null && datos.cabezas !== 1) throw new BajaInvalida('La baja de un animal es de una cabeza.');
  if (datos.cabezas <= 0) throw new BajaInvalida('Las cabezas deben ser mayores que cero.');
  if (datos.loteId !== null && datos.categoria === null)
    throw new BajaInvalida('La baja de un lote lleva su categoría.');
}

function exigirCausaYDetalle(datos: DatosDeBaja): void {
  if (datos.tipo === 'muerte' && datos.causa === null) throw new MuerteSinCausa('Diga de qué murió el animal.');
  if (datos.tipo !== 'muerte' && datos.causa !== null) throw new BajaInvalida('Solo la muerte lleva causa.');
  const pideDetalle = TIPOS_CON_DETALLE.includes(datos.tipo) || datos.causa === 'otra';
  if (pideDetalle && datos.detalleDeCausa === null)
    throw new BajaInvalida('Escriba el detalle: qué ocurrió, o a quién se donó.');
  exigirTextoCorto(datos.detalleDeCausa, { maximo: 300, campo: 'Detalle' }, BajaInvalida);
}

/**
 * Las reglas de una baja: a quién afecta, su venta, su causa y su detalle.
 * @throws BajaInvalida o MuerteSinCausa si no las cumple.
 */
export function exigirDatosDeBaja(datos: DatosDeBaja): void {
  exigirIdentidad(datos);
  if ((datos.tipo === 'venta') !== (datos.ventaId !== null))
    throw new BajaInvalida('Solo la baja por venta se liga a una venta, y toda venta lleva la suya.');
  exigirCausaYDetalle(datos);
  exigirPositivo(datos.pesoKg, 'Peso', BajaInvalida);
  exigirTextoCorto(datos.observaciones, { maximo: 500, campo: 'Observaciones' }, BajaInvalida);
}
