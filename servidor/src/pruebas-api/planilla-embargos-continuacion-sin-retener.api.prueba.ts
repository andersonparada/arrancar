/** PL-EMB-2c: la orden que continúa a otra y todavía no ha retenido nada se corrige y se anula. */
import { expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { continuar, terminarPorReduccion } from './planilla-embargos-continuacion.soporte.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { prepararEmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();

it('no dice «Ya se descontó» por lo que retuvo la primera, y la API la anula', async () => {
  const base = await prepararEmbargoRetenido(entorno, 'Continuar sin retener', { montoTotal: '1000.00' });
  await terminarPorReduccion(base);
  const { id } = (await continuar(base, { cuota: '100.00', montoTotal: '500.00' })).cuerpo;

  const ficha = (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo;

  expect(Number(ficha.descontado)).toBeGreaterThan(0);
  const bloqueos = (ficha.acciones as Array<{ accion: string; bloqueo: string | null }>).filter(
    ({ accion }) => accion === 'corregir' || accion === 'anular',
  );
  expect(bloqueos.map(({ bloqueo }) => bloqueo)).toEqual([null, null]);
  const anulada = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/anular`, {
    motivo: 'La continuación se registró dos veces',
  });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
});
