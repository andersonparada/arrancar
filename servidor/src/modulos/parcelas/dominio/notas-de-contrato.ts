import type { LadoDeContrato, QuienPagaElIusi } from './datos-de-contrato.js';

/** La nota fiscal fija de la ficha (dictamen §5, V-7 y C-10): Parcelas informa, no calcula ni declara. */
export const NOTA_FISCAL_DE_RENTA =
  'Parcelas no calcula impuestos. La renta en especie sí tiene efecto fiscal: el arrendamiento es hecho generador del IVA por el valor de lo recibido (Ley del IVA, art. 3) y, si la empresa entrega producto como renta, esa entrega es una permuta (art. 3, inc. 1); en ISR la renta se grava en dinero o en especie. La renta en porcentaje de la cosecha es renta contingente: se reconoce cuando se conoce la cosecha.';

/** En los contratos recibidos (R-5): el arrendador que no emite factura FEL. */
export const NOTA_DE_ARRENDADOR_SIN_FEL =
  'Si el arrendador no emite factura FEL, la renta que se le paga no es un gasto deducible ni da crédito fiscal, pero la renta devengada sigue siendo una deuda de la empresa; consulte a su contador.';

/** Ayuda sobre quién paga el IUSI (C-10). */
export const NOTA_DEL_IUSI_POR_PACTO =
  'Si lo paga el arrendatario por pacto, en el fondo es parte de la renta (mayor renta del arrendador), no un impuesto propio del arrendatario.';

/** Las notas que acompañan la ficha del contrato, según su lado y quién paga el IUSI. */
export function notasDeContrato(contrato: { lado: LadoDeContrato; iusiACargoDe: QuienPagaElIusi }): string[] {
  const notas = [NOTA_FISCAL_DE_RENTA];
  if (contrato.lado === 'recibido') notas.push(NOTA_DE_ARRENDADOR_SIN_FEL);
  if (contrato.iusiACargoDe === 'arrendatario') notas.push(NOTA_DEL_IUSI_POR_PACTO);
  return notas;
}
