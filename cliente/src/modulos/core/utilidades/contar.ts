/** «1 artículo», «3 artículos»: la cantidad con su palabra en singular o plural. */
export const contar = (cantidad: number, uno: string, varios: string): string =>
  `${cantidad} ${cantidad === 1 ? uno : varios}`;
