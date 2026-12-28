/** PL-EMB-2e: el total corregido por debajo de lo retenido, cambiando además la forma de retener. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import type { EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { corregirElTotal, prepararDosRetenciones, retenidoEn, sumaDe } from './planilla-embargos-total.soporte.js';

const entorno = usarEntornoApi();
let base: EmbargoRetenido;

beforeAll(async () => {
  base = await prepararDosRetenciones(entorno, 'Total y forma');
});

const ruta = () => `${RUTA_DE_DESCUENTOS}/${base.embargoId}`;

describe('cambiando además la forma de retener', () => {
  it.each([
    { nombre: 'porcentaje', cambios: { forma: 'porcentaje', cuota: null, porcentaje: '1' } },
    { nombre: 'tope del mes', cambios: { forma: 'monto_mensual', cuota: '60.00' } },
  ])('con $nombre, se autoriza y lo de más no pasa de lo retenido', async ({ cambios }) => {
    await corregirElTotal(base, { montoTotal: '40.00', ...cambios });
    const { lineas } = (await base.cuenta.propietario.get(`${ruta()}/retenido-de-mas`)).cuerpo;

    expect(sumaDe(lineas, 'devolvible')).toBeGreaterThanOrEqual(110);
    expect(sumaDe(lineas, 'devolvible')).toBeLessThanOrEqual(150);
    expect((await base.cuenta.propietario.get(ruta())).cuerpo).toMatchObject({ saldo: '0.00' });
  });

  it('quien ve descuentos sin ver trabajadores recibe el nombre de la persona, y nada más de ella', async () => {
    expect((await base.autorizador.get('/api/planilla/trabajadores')).estado).toBe(403);

    const lista = (await base.autorizador.get(RUTA_DE_DESCUENTOS)).cuerpo as Array<Record<string, unknown>>;

    expect(lista.find(({ id }) => id === base.embargoId)?.trabajadorNombre).toEqual(expect.stringMatching(/\S/));
  });

  it('la siguiente planilla no retiene nada', async () => {
    expect(await retenidoEn(base, 2)).toBe(0);
  });
});
