import type { FormaDeRenta, LadoDeContrato, QuienPagaElIusi } from './datos-de-contrato.js';

/** La nota fiscal fija de la ficha (dictamen §5, V-7 y C-10): Parcelas informa, no calcula ni declara. */
export const NOTA_FISCAL_DE_RENTA =
  'Parcelas no calcula impuestos. La renta, en dinero o en especie, puede causar ISR a quien la cobra.';

/** Con cualquier renta pactada: la ley no distingue cómo se paga. No afirma tasa ni régimen. */
export const NOTA_DEL_IVA_DE_LA_RENTA =
  'Arrendar un inmueble está entre las operaciones que grava la Ley del IVA (art. 3, numeral 4), se pague en dinero o en especie. Si se paga IVA, cuánto y con qué factura depende del régimen de quien cobra la renta; consulte a su contador.';

/** Solo si la renta se paga en especie: el valor de lo entregado y la permuta. */
export const NOTA_DE_RENTA_EN_ESPECIE =
  'Como la renta se paga en especie, cuenta el valor de lo que se entrega. Quien entrega su producto como renta hace una permuta, que la Ley del IVA también grava (art. 3, numeral 1).';

/** Solo si la renta es un porcentaje de la cosecha. */
export const NOTA_DE_RENTA_CONTINGENTE =
  'La renta en porcentaje de la cosecha es renta contingente: se reconoce cuando se conoce la cosecha.';

/** En los contratos recibidos (R-5): el arrendador que no emite factura FEL. */
export const NOTA_DE_ARRENDADOR_SIN_FEL =
  'Si el arrendador no emite factura FEL, la renta que se le paga no es un gasto deducible ni da crédito fiscal, pero la renta devengada sigue siendo una deuda de la empresa; consulte a su contador.';

/** Ayuda sobre quién paga el IUSI (C-10). */
export const NOTA_DEL_IUSI_POR_PACTO =
  'Si lo paga el arrendatario por pacto, en el fondo es parte de la renta (mayor renta del arrendador), no un impuesto propio del arrendatario.';

type ContratoConNotas = {
  lado: LadoDeContrato;
  iusiACargoDe: QuienPagaElIusi;
  formaDeRenta: FormaDeRenta | null;
};

/** La nota de siempre, con el IVA si hay renta y lo de la especie solo si el contrato se paga así. */
function notaFiscal(formaDeRenta: FormaDeRenta | null): string {
  const notas = [NOTA_FISCAL_DE_RENTA];
  if (formaDeRenta !== null) notas.push(NOTA_DEL_IVA_DE_LA_RENTA);
  if (formaDeRenta?.startsWith('especie')) notas.push(NOTA_DE_RENTA_EN_ESPECIE);
  if (formaDeRenta === 'especie_porcentaje') notas.push(NOTA_DE_RENTA_CONTINGENTE);
  return notas.join(' ');
}

/** Las notas que acompañan la ficha del contrato, según su lado, cómo se paga la renta y quién paga el IUSI. */
export function notasDeContrato(contrato: ContratoConNotas): string[] {
  const notas = [notaFiscal(contrato.formaDeRenta)];
  if (contrato.lado === 'recibido') notas.push(NOTA_DE_ARRENDADOR_SIN_FEL);
  if (contrato.iusiACargoDe === 'arrendatario') notas.push(NOTA_DEL_IUSI_POR_PACTO);
  return notas;
}
