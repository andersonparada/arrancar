import { etiquetaDe, type DocumentoPorCobrar } from '../documento-por-cobrar.js';
import { RetencionMayorQueElSaldo, RetencionNoCabeEnNingunCargo } from './errores-de-cobros.js';

/** Un cargo vigente de la factura retenida, con lo que debe y lo que le queda libre en este cobro, en centavos. */
export interface CargoCandidato {
  documento: DocumentoPorCobrar;
  saldoCentavos: number;
  /** Su saldo menos lo que este mismo cobro ya le aplica en dinero, otras retenciones y diferencias perdonadas. */
  libreCentavos: number;
}

const suma = (valores: readonly number[]): number => valores.reduce((total, valor) => total + valor, 0);

/**
 * De qué cargo se descuenta una retención que no dice cuál: es de la factura, no de un cargo, y no se parte. Con un
 * solo cargo, ese (lo revisa después `exigirQueCabenEnCadaCargo`); con varios, el más antiguo donde quepa entera.
 * `candidatos` viene del más antiguo al más nuevo.
 * @throws RetencionNoCabeEnNingunCargo, RetencionMayorQueElSaldo
 */
export function elegirCargoDeLaRetencion(
  candidatos: readonly [CargoCandidato, ...CargoCandidato[]],
  montoCentavos: number,
): DocumentoPorCobrar {
  const [primero] = candidatos;
  if (candidatos.length === 1) return primero.documento;
  const elegido = candidatos.find(({ libreCentavos }) => libreCentavos >= montoCentavos);
  if (elegido) return elegido.documento;
  if (suma(candidatos.map(({ libreCentavos }) => libreCentavos)) >= montoCentavos) {
    throw new RetencionNoCabeEnNingunCargo(montoCentavos);
  }
  const saldos = suma(candidatos.map(({ saldoCentavos }) => saldoCentavos));
  throw new RetencionMayorQueElSaldo(etiquetaDe(primero.documento), saldos);
}
