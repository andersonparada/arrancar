/** Una fecha «2026-12-27» suelta: no la que es parte de un nombre de archivo, un código o una fecha con hora. */
const FECHA = /(?<![\w./-])((?:19|20)\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?![\w/-])/g;

/** Una cifra como la guarda la base, con tres o más decimales y ceros de relleno: «120.0000», «2.5000». */
const CIFRA_CON_RELLENO = /(?<![\w.,/])(Q )?(\d+)\.(\d{2,5}0)(?!\w|\.\d)/g;

function cifra(...[, moneda, entero, decimales]: string[]): string {
  const utiles = decimales!.replace(/0+$/, '');
  // Un monto conserva sus dos decimales.
  const fraccion = moneda ? utiles.padEnd(2, '0') : utiles;
  const miles = entero!.replace(/\B(?=(\d{3})+$)/g, ',');
  return `${moneda ?? ''}${miles}${fraccion ? `.${fraccion}` : ''}`;
}

/**
 * Un mensaje como lo lee una persona: las fechas como «27/12/2026» y las cantidades sin ceros de relleno. Se aplica a
 * lo que sale de la API, así ningún mensaje muestra un dato como viene de la base.
 */
export const textoLegible = (texto: string): string =>
  texto.replace(FECHA, '$3/$2/$1').replace(CIFRA_CON_RELLENO, cifra);
