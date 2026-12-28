/** «a», «a y b», «a, b y c». */
export const enumerar = (partes: string[]): string =>
  partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
