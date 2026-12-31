import type { BalanceGeneral } from '../../../dominio/estados/balance-general.js';

/**
 * Un rubro de activo o de pasivo en negativo casi nunca es correcto: suele ser dinero que quedó en una cuenta por
 * clasificar (un aporte sin su cuenta rebaja «Otros activos»). El patrimonio sí puede serlo y no se señala.
 */
export function notasDelBalance({ secciones }: Pick<BalanceGeneral, 'secciones'>): string[] {
  const alReves = secciones
    .filter(({ clave }) => clave !== 'patrimonio')
    .flatMap(({ filas }) => filas)
    .filter(({ importeCentavos }) => importeCentavos < 0);
  return alReves.map(
    ({ nombre }) =>
      `Revise «${nombre}»: sale en negativo. Suele ser un movimiento que quedó en una cuenta por clasificar; búsquelo ` +
      'en el Balance de comprobación y complete su enlace contable. Lo ya contabilizado sigue ahí hasta que lo pase ' +
      'a su cuenta con una partida manual.',
  );
}
