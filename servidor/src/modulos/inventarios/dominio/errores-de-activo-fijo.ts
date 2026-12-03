import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El activo elegido en una salida a obra o a mantenimiento no existe, o no está en el estado que el destino pide. */
export class ActivoDeSalidaInvalido extends ReglaDeNegocioInfringida {
  readonly codigo = 'activo_de_salida_invalido';
}

/** Un recálculo cambiaría el costo de una salida a obra, y el activo ya recibió el costo anterior. */
export class RecalculoCambiaSalidaDeObra extends ReglaDeNegocioInfringida {
  readonly codigo = 'recalculo_cambia_salida_de_obra';

  constructor(readonly documentoIds: readonly string[]) {
    super(
      'Esto cambiaría el costo de una salida a obra o uso propio, y el activo ya recibió el costo anterior. ' +
        'Anule esa salida, registre esto y vuelva a registrar la salida.',
      { documentoIds: [...documentoIds] },
    );
  }
}

export const SIN_ACTIVO = (): ActivoDeSalidaInvalido => new ActivoDeSalidaInvalido('El activo elegido no existe.');

export const ACTIVO_NO_EN_CONSTRUCCION = (codigo: string): ActivoDeSalidaInvalido =>
  new ActivoDeSalidaInvalido(
    `El activo ${codigo} no está en construcción: a obra o uso propio solo se saca hacia un activo en construcción.`,
  );

export const ACTIVO_DADO_DE_BAJA = (codigo: string): ActivoDeSalidaInvalido =>
  new ActivoDeSalidaInvalido(`El activo ${codigo} está dado de baja: no recibe mantenimiento.`);
