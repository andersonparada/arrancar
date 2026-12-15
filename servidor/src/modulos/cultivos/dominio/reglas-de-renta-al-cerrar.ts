import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { aTexto, porcentajeDe } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Lo que una renta en porcentaje devengó contra el tope que le da la cosecha real. */
export interface CuentaDeRentaEnPorcentaje {
  contratoId: string;
  porcentaje: string;
  /** El % del contrato por lo cosechado en sus parcelas. */
  tope: string;
  devengado: string;
}

/**
 * Cuánto lleva devengado un contrato de renta en porcentaje contra el % de lo cosechado en sus parcelas. Nulo si el contrato
 * no paga en porcentaje o el ciclo no tiene cosechas de qué sacarlo (`cosechado` nulo).
 */
export function cuentaDeRentaEnPorcentaje(
  contrato: ContratoDeRenta,
  entrada: { devengado: string; cosechado: string | null },
): (CuentaDeRentaEnPorcentaje & { pasaDelTope: boolean }) | null {
  if (contrato.formaDeRenta !== 'especie_porcentaje' || contrato.porcentajeDeCosecha === null) return null;
  if (entrada.cosechado === null) return null;
  const tope = porcentajeDe(contrato.porcentajeDeCosecha, cantidadEnDiezmilesimas(entrada.cosechado));
  const devengado = cantidadEnDiezmilesimas(entrada.devengado);
  return {
    contratoId: contrato.contratoId,
    porcentaje: contrato.porcentajeDeCosecha,
    tope: aTexto(tope),
    devengado: aTexto(devengado),
    pasaDelTope: devengado > tope,
  };
}
