import { TIPOS_DE_PROVISION, type TipoDeProvision } from './movimiento-de-provision.js';
import { llaveDeSaldo, type SaldosDeProvision } from './cargo-a-provisiones.js';

/** Lo que queda de una provisión y se libera: el saldo después de lo cargado, nunca uno deudor. */
export interface LiberacionDeRelacion {
  relacionId: string;
  tipo: TipoDeProvision;
  montoCentavos: number;
}

/** Una relación que termina y las provisiones que se le liberan (por omisión las cuatro). */
export interface RelacionALiberar {
  relacionId: string;
  tipos?: readonly TipoDeProvision[];
}

/**
 * Al terminar una relación con su finiquito (P-33) lo que sobra de las provisiones se libera: ya no hay a quién pagárselo.
 * `saldos` es el de toda la cadena de antigüedad y `cargados` lo que esa misma planilla cargó contra cada provisión. Un
 * saldo deudor (se pagó de más) no se libera: lo muestra la cuadratura (C6).
 */
export function liberarAlTerminar(
  relaciones: readonly RelacionALiberar[],
  datos: { saldos: SaldosDeProvision; cargados: ReadonlyMap<string, number> },
): LiberacionDeRelacion[] {
  const liberaciones: LiberacionDeRelacion[] = [];
  for (const { relacionId, tipos } of relaciones) {
    for (const tipo of tipos ?? TIPOS_DE_PROVISION) {
      const llave = llaveDeSaldo(relacionId, tipo);
      const restante = (datos.saldos.get(llave) ?? 0) - (datos.cargados.get(llave) ?? 0);
      if (restante > 0) liberaciones.push({ relacionId, tipo, montoCentavos: restante });
    }
  }
  return liberaciones;
}
