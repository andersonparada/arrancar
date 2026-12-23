import { aTexto } from '../../../dominio/reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from '../../../dominio/renta-en-especie.js';
import type { DevengoDeRenta } from '../../puertos/renta-en-especie.js';

/** Los devengos de un contrato sumados: cantidad en diezmilésimas, monto en centavos y el último artículo, valor y rubro. */
export function resumenDe(devengos: readonly DevengoDeRenta[]) {
  const ultimo = devengos.at(-1);
  const cantidad = devengos.reduce((suma, devengo) => suma + cantidadEnDiezmilesimas(devengo.cantidad), 0n);
  const montoCentavos = devengos.reduce((suma, devengo) => suma + devengo.montoCentavos, 0);
  return { cantidad: aTexto(cantidad), montoCentavos, ultimo };
}

/** El valor del último devengo del contrato y el precio de catálogo del producto. */
export function valoresDe(entrada: {
  ultimo: DevengoDeRenta | undefined;
  producto: { precioDeReferencia: string | null } | undefined;
}) {
  const { ultimo, producto } = entrada;
  return {
    ultimoValorUnitario: ultimo?.valorUnitario ?? null,
    valorDeCatalogo: producto?.precioDeReferencia ?? null,
  };
}

/** `2026-10-15` como `15/10/2026`. */
export const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');
