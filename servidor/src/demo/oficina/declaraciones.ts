/**
 * Los meses que cada empresa ya presentó a la SAT. Sin declararlos, el formulario del último mes no sabe con qué saldo
 * empieza y dice «Por confirmar» en lugar del impuesto que enseña el guion.
 */
import type { Libros } from './empresa.js';
import { habilDesde, mesSiguiente } from './plan.js';

/** El primer mes en Arrancar no trae saldo a favor: se escribe, porque nunca se supone. */
const SIN_SALDO_ANTERIOR = { remanenteDeRetencionesAnterior: '0.00', remanenteDeCreditoAnterior: '0.00' };

/** En orden, todos menos el último, que todavía está por presentarse. */
export async function declararMesesPresentados({ contadora, plan }: Libros): Promise<void> {
  for (const { mes, posicion } of plan.meses.slice(0, -1)) {
    await contadora.post(`/api/libro-de-compras/periodos/${mes}/declarar`, {
      fechaDePresentacion: habilDesde(mesSiguiente(mes), 24),
      ...(posicion === 0 ? SIN_SALDO_ANTERIOR : {}),
    });
  }
}
