import { TIPOS_DE_PROVISION, type TipoDeProvision } from './movimiento-de-provision.js';
import { llaveDeSaldo, type SaldosDeProvision } from './cargo-a-provisiones.js';

/** Lo que queda de una provisión y se libera: el saldo después de lo cargado, nunca uno deudor. */
export interface LiberacionDeRelacion {
  relacionId: string;
  tipo: TipoDeProvision;
  montoCentavos: number;
}

/**
 * Al terminar una relación con su finiquito (P-33) lo que sobra de cada una de las cuatro provisiones se libera: ya no
 * hay a quién pagárselo. `cargados` es lo que esa misma planilla cargó contra cada provisión. Un saldo deudor (se
 * pagó de más) no se libera: lo muestra la cuadratura (C6).
 */
export function liberarAlTerminar(
  relacionIds: readonly string[],
  datos: {
    saldos: SaldosDeProvision;
    cargados: ReadonlyMap<string, number>;
    /** Solo estos tipos; por omisión los cuatro. */
    tipos?: readonly TipoDeProvision[];
  },
): LiberacionDeRelacion[] {
  const liberaciones: LiberacionDeRelacion[] = [];
  for (const relacionId of relacionIds) {
    for (const tipo of datos.tipos ?? TIPOS_DE_PROVISION) {
      const llave = llaveDeSaldo(relacionId, tipo);
      const restante = (datos.saldos.get(llave) ?? 0) - (datos.cargados.get(llave) ?? 0);
      if (restante > 0) liberaciones.push({ relacionId, tipo, montoCentavos: restante });
    }
  }
  return liberaciones;
}
