/** PL-EMB-2e: una pensión con el total cubierto por la corrección se cierra, aunque no quede nada que devolver. */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { prepararEmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { corregirElTotal, retenidoEn, sumaDe } from './planilla-embargos-total.soporte.js';
import {
  PERMISOS_DE_CAJERO,
  lineasPorPagar,
  pagarPorApi,
  porTransferencia,
  usuarioDeRetenciones,
} from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();

describe('una pensión con todo entregado al juzgado y un embargo común al lado', () => {
  it('al corregir su total queda cubierta y el común ya no tiene el límite de «con alimentos»', async () => {
    const base = await prepararEmbargoRetenido(entorno, 'Pension entregada', {
      clase: 'embargo_alimentos',
      montoTotal: '300.00',
    });
    const cajero = await usuarioDeRetenciones(entorno, { base, nombres: 'Cajero', permisos: PERMISOS_DE_CAJERO });
    const [linea] = await lineasPorPagar(cajero);
    await pagarPorApi(cajero, porTransferencia(base, [linea!.lineaId]));
    const comun = await crearDescuento(
      base.cuenta.propietario,
      embargoDe(base.escenario, { cuota: '1000.00', expediente: '01234-2026-00099' }),
    );
    const delComun = { ...base, embargoId: comun.id };

    await corregirElTotal(base, { cuota: '100.00', montoTotal: '100.00' });

    const ruta = `${RUTA_DE_DESCUENTOS}/${base.embargoId}`;
    const { cuerpo: ficha } = await base.cuenta.propietario.get(ruta);
    expect(ficha).toMatchObject({ saldo: '0.00', estado: 'terminado' });
    const deMas = await base.cuenta.propietario.get(`${ruta}/retenido-de-mas`);
    expect(sumaDe(deMas.cuerpo.lineas, 'devolvible')).toBe(0);
    // Con la pensión presente solo tomaría el 10 % adicional de una semana de Q1,800.
    expect(await retenidoEn(delComun, 1)).toBeGreaterThan(400);
  });
});
