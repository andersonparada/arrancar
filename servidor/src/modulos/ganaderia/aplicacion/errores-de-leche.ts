import { RecursoDuplicado } from '../../core/compartido/aplicacion/errores.js';

/** La hembra ya tiene un control lechero ese día: corregirlo es editarlo, no crear otro (HTTP 409). */
export class ControlLecheroYaRegistrado extends RecursoDuplicado {
  override readonly codigo: string = 'control_lechero_ya_registrado';
}
