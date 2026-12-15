import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { aTexto, porcentajeDe } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Lo que una renta en porcentaje devengó contra el tope que le da la cosecha real. */
export interface CuentaDeRentaEnPorcentaje {
  contratoId: string;
  porcentaje: string;
  /** El % del contrato por lo cosechado en sus parcelas; sin cosecha vigente es cero. */
  tope: string;
  devengado: string;
}

/** La cuenta con su diferencia: el tope menos lo devengado, en diezmilésimas (negativa si se devengó de más). */
export interface CuentaConDiferencia extends CuentaDeRentaEnPorcentaje {
  pasaDelTope: boolean;
  diferenciaEnDiezmilesimas: bigint;
}

/**
 * Cuánto lleva devengado un contrato de renta en porcentaje contra el % de lo cosechado en sus parcelas. Si el ciclo no
 * tiene ninguna cosecha vigente (`cosechado` nulo, como en una pérdida total) el tope es cero: el arrendante comparte el
 * riesgo. Nulo si el contrato no paga en porcentaje.
 */
export function cuentaDeRentaEnPorcentaje(
  contrato: ContratoDeRenta,
  entrada: { devengado: string; cosechado: string | null },
): CuentaConDiferencia | null {
  if (contrato.formaDeRenta !== 'especie_porcentaje' || contrato.porcentajeDeCosecha === null) return null;
  const base = entrada.cosechado === null ? 0n : cantidadEnDiezmilesimas(entrada.cosechado);
  const tope = porcentajeDe(contrato.porcentajeDeCosecha, base);
  const devengado = cantidadEnDiezmilesimas(entrada.devengado);
  return {
    contratoId: contrato.contratoId,
    porcentaje: contrato.porcentajeDeCosecha,
    tope: aTexto(tope),
    devengado: aTexto(devengado),
    pasaDelTope: devengado > tope,
    diferenciaEnDiezmilesimas: tope - devengado,
  };
}
