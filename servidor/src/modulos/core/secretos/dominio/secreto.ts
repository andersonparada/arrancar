const OCULTO = '[oculto]';

/**
 * Un valor que no debe verse: al imprimirlo, registrarlo o convertirlo a JSON sale `[oculto]`. Quien de verdad lo
 * necesita lo pide con `revelar()`, y así cada uso se puede buscar en el código.
 */
export class Secreto {
  readonly #valor: string;

  constructor(valor: string) {
    this.#valor = valor;
  }

  revelar(): string {
    return this.#valor;
  }

  toString(): string {
    return OCULTO;
  }

  toJSON(): string {
    return OCULTO;
  }

  /** Lo que usan `console.log` y `util.inspect`. */
  [Symbol.for('nodejs.util.inspect.custom')](): string {
    return OCULTO;
  }
}
