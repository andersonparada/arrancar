/** El IGSS del mes: se declara, se presenta y se paga desde Planilla, que deja el movimiento y su partida. */
import { crear } from '../comunes.js';
import type { Libros } from './empresa.js';

const RUTA = '/api/planilla/declaraciones';

export async function pagarElIgss({ contadora, cuentaBancariaId }: Libros, mes: string, fecha: string): Promise<void> {
  const id = await crear(contadora, RUTA, { mes: `${mes}-01` });
  await contadora.post(`${RUTA}/${id}/presentada`, { numeroDePlanillaIgss: `EJEMPLO-${mes}`, fecha });
  await contadora.post(`${RUTA}/${id}/pagar`, { cuentaBancariaId, fecha, referencia: `IGSS de ${mes}` });
}
