import { TrasladoInvalido } from './errores-de-traslados.js';
import type { ClaseDeTraslado, DatosDeTraslado } from './traslado.js';

const dentroDe = (texto: string | null, maximo: number): boolean =>
  texto === null || (texto.length >= 1 && texto.length <= maximo && texto === texto.trim());

/**
 * La guía de movilización solo existe cuando el traslado sale de la finca; su fecha va con ella. Un traslado dentro de
 * la finca necesita el potrero de destino (si no, no cambia nada) y siempre lleva al menos una cabeza.
 * @throws TrasladoInvalido si algo no cumple.
 */
export function exigirDatosDelTraslado(datos: DatosDeTraslado, clase: ClaseDeTraslado): void {
  if (!Number.isInteger(datos.cabezas) || datos.cabezas <= 0)
    throw new TrasladoInvalido('El traslado lleva al menos una cabeza.');
  if (clase === 'interno' && datos.parcelaDeDestinoId === null)
    throw new TrasladoInvalido('Un traslado dentro de la finca necesita el potrero de destino.');
  exigirGuia(datos, clase);
  exigirTextos(datos);
}

function exigirGuia(datos: DatosDeTraslado, clase: ClaseDeTraslado): void {
  if (clase === 'interno' && datos.guiaDeMovilizacion !== null)
    throw new TrasladoInvalido('La guía de movilización es solo para los traslados entre fincas.');
  if (datos.fechaDeLaGuia !== null && datos.guiaDeMovilizacion === null)
    throw new TrasladoInvalido('La fecha de la guía necesita el número de la guía.');
}

function exigirTextos(datos: DatosDeTraslado): void {
  if (!dentroDe(datos.guiaDeMovilizacion, 40)) throw new TrasladoInvalido('La guía lleva de 1 a 40 caracteres.');
  if (!dentroDe(datos.transportista, 120)) throw new TrasladoInvalido('El transportista lleva de 1 a 120 caracteres.');
  if (!dentroDe(datos.placa, 15)) throw new TrasladoInvalido('La placa lleva de 1 a 15 caracteres.');
  if (!dentroDe(datos.observaciones, 300)) throw new TrasladoInvalido('Las observaciones llevan hasta 300 caracteres.');
}
