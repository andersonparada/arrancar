import { RecursoDuplicado } from '../../core/compartido/aplicacion/errores.js';

/** El animal ya tiene un pesaje ese día: corregirlo es editarlo, no crear otro (HTTP 409). */
export class PesajeYaRegistrado extends RecursoDuplicado {
  override readonly codigo: string = 'pesaje_ya_registrado';
}

/** El lote ya tiene un pesaje ese día (HTTP 409). */
export class PesajeDeLoteYaRegistrado extends RecursoDuplicado {
  override readonly codigo: string = 'pesaje_de_lote_ya_registrado';
}

/** La misma clave de captura llegó con otro contenido: no es un reintento, es otro pesaje (HTTP 409). */
export class ClaveDeCapturaReutilizada extends RecursoDuplicado {
  override readonly codigo: string = 'clave_de_captura_reutilizada';

  constructor() {
    super('Esa clave de captura ya se usó con otro contenido: registre el pesaje de nuevo.');
  }
}
