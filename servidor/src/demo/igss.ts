/** El IGSS del mes: se declara, se presenta y se paga desde Planilla, que deja el movimiento y su partida. */
import { aCentavos, deCentavos } from '../modulos/core/compartido/dominio/centavos.js';
import { crear } from './comunes.js';
import type { ClienteDeDemo } from './cliente.js';

const RUTA = '/api/planilla/declaraciones';

/** Quien declara y paga, y la cuenta de la que sale. */
export interface QuienPagaElIgss {
  contadora: ClienteDeDemo;
  cuentaBancariaId: string;
}

export async function pagarElIgss(
  { contadora, cuentaBancariaId }: QuienPagaElIgss,
  mes: string,
  fecha: string,
): Promise<void> {
  const id = await crear(contadora, RUTA, { mes: `${mes}-01` });
  // En la finca de ejemplo el portal cobra lo mismo que el estimado.
  const { total, ajusteEstimado } = await contadora.get<{ total: string; ajusteEstimado: string | null }>(
    `${RUTA}/${id}`,
  );
  const totalDeLaBoleta = deCentavos(aCentavos(total) + aCentavos(ajusteEstimado ?? '0'));
  const presentacion = { numeroDePlanillaIgss: `EJEMPLO-${mes}`, fecha, totalDeLaBoleta };
  await contadora.post(`${RUTA}/${id}/presentada`, presentacion);
  await contadora.post(`${RUTA}/${id}/pagar`, { cuentaBancariaId, fecha, referencia: `IGSS de ${mes}` });
}
