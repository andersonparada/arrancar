/** PL-EMB-2e: el total de una orden queda por debajo de lo ya retenido; lo de más se devuelve una sola vez. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { herramientasDe } from './planilla-embargos-correcciones.soporte.js';
import type { EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import {
  corregirElTotal,
  devolverLoDeMas,
  prepararDosRetenciones,
  retenidoEn,
  sumaDe,
} from './planilla-embargos-total.soporte.js';
import { pagarPorApi, porTransferencia, prepararPagoDeRetencion } from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();

const ficha = async (base: EmbargoRetenido) =>
  (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}`)).cuerpo;
const deMas = async (base: EmbargoRetenido) =>
  (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/retenido-de-mas`)).cuerpo.lineas;

describe('el total corregido por debajo de lo retenido', () => {
  let base: EmbargoRetenido;

  beforeAll(async () => {
    base = await prepararDosRetenciones(entorno, 'Total corregido');
  });

  it('no se escribe directo, ni por la ficha ni por la base', async () => {
    const editada = await base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${base.embargoId}`, {
      montoTotal: '100.00',
    });

    expect(editada.estado).toBeGreaterThanOrEqual(400);
    await expect(
      herramientasDe(base).escribir('descuentos_programados', base.embargoId, 'monto_total = 100'),
    ).rejects.toThrow();
  });

  it('lo autoriza otra persona y la orden queda cubierta, sin saldo negativo', async () => {
    await corregirElTotal(base, { montoTotal: '100.00' });

    expect(await ficha(base)).toMatchObject({ montoTotal: '100.00', saldo: '0.00', estado: 'terminado' });
    expect(sumaDe(await deMas(base), 'devolvible')).toBe(50);
  });

  it('la siguiente planilla ya no retiene', async () => {
    expect(await retenidoEn(base, 2)).toBe(0);
  });

  it('se devuelve una sola vez y la orden sigue terminada como cubierta', async () => {
    await devolverLoDeMas(base, '50.00');

    expect(await deMas(base)).toEqual([]);
    expect(await ficha(base)).toMatchObject({ saldo: '0.00', estado: 'terminado' });
    const otra = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/devoluciones`, {
      causa: 'sobre_lo_ordenado',
      documentoDeRespaldo: 'Oficio 45-2026',
      motivo: 'El oficio siempre dijo cien',
    });
    expect(otra.estado).toBeGreaterThanOrEqual(400);
    expect(await retenidoEn(base, 3)).toBe(0);
  });
});

describe('con una parte ya entregada al juzgado', () => {
  it('lo entregado no vuelve al trabajador: solo se informa', async () => {
    const pago = await prepararPagoDeRetencion(entorno, 'Total entregado');
    const base: EmbargoRetenido = pago;
    await pagarPorApi(pago.cajero, porTransferencia(pago, [pago.linea.id]));
    await retenidoEn(base, 1);

    await corregirElTotal(base, { montoTotal: '50.00' });
    const lineas = await deMas(base);

    expect(sumaDe(lineas, 'devolvible')).toBe(100);
    expect(sumaDe(lineas, 'entregadoDeMas')).toBe(50);
    expect(await ficha(base)).toMatchObject({ saldo: '0.00' });
  });
});
