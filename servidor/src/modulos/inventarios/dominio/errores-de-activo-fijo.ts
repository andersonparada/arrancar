import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El activo elegido en una salida a obra o a mantenimiento no existe, o no está en el estado que el destino pide. */
export class ActivoDeSalidaInvalido extends ReglaDeNegocioInfringida {
  readonly codigo = 'activo_de_salida_invalido';
}

export const SIN_ACTIVO = (): ActivoDeSalidaInvalido => new ActivoDeSalidaInvalido('El activo elegido no existe.');

export const ACTIVO_NO_EN_CONSTRUCCION = (codigo: string): ActivoDeSalidaInvalido =>
  new ActivoDeSalidaInvalido(
    `El activo ${codigo} no está en construcción: a obra o uso propio solo se saca hacia un activo en construcción.`,
  );

export const ACTIVO_DADO_DE_BAJA = (codigo: string): ActivoDeSalidaInvalido =>
  new ActivoDeSalidaInvalido(`El activo ${codigo} está dado de baja: no recibe mantenimiento.`);
