/** PL-EMB-2b: corregir lo que pide una orden aplicada no deja por autorizar algo que la base no admite. */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { codigoDe, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
const RESPALDO = { documentoDeRespaldo: 'Oficio 45-2026', motivo: 'El oficio siempre lo dijo así' };
const CUOTA = { forma: 'cuota', cuota: '60.00', ...RESPALDO };

const pedir = (base: EmbargoRetenido, cuerpo: Record<string, unknown>) =>
  base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/lo-que-pide`, cuerpo);

/** Autoriza la única solicitud pendiente y devuelve cómo quedó la orden. */
async function autorizar(base: EmbargoRetenido) {
  const bandeja = await base.autorizador.get(`${BANDEJA}?estado=solicitada`);
  const [solicitud] = bandeja.cuerpo as Array<{ id: string }>;
  const resuelta = await base.autorizador.post(`${BANDEJA}/${solicitud!.id}/resolver`, {
    decision: 'autorizar',
    revisoElDocumento: true,
  });
  expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
  return (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}`)).cuerpo;
}

describe('una orden en porcentaje que manda el mismo porcentaje del finiquito', () => {
  it('no se pide en cuota sin decir la nueva medida; con ella se autoriza', async () => {
    const base = await prepararEmbargoRetenido(entorno, 'Porcentaje del finiquito', {
      forma: 'porcentaje',
      cuota: null,
      porcentaje: '10',
      enLaLiquidacion: 'porcentaje_de_la_orden',
    });

    const rechazada = await pedir(base, CUOTA);
    expect(codigoDe(rechazada)).toBe('descuento_porcentaje_de_la_orden_sin_porcentaje');

    const pedida = await pedir(base, { ...CUOTA, enLaLiquidacion: 'no_alcanza' });
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    expect(await autorizar(base)).toMatchObject({ forma: 'cuota', cuota: '60.00', enLaLiquidacion: 'no_alcanza' });
  });
});

describe('una orden con monto ordenado para el finiquito', () => {
  it('no se baja el total bajo ese monto; corrigiendo los dos se autoriza', async () => {
    const base = await prepararEmbargoRetenido(entorno, 'Monto del finiquito', {
      montoTotal: '5000.00',
      enLaLiquidacion: 'monto_ordenado',
      montoEnLaLiquidacion: '5000.00',
    });
    const conTotal = { ...CUOTA, montoTotal: '3000.00' };

    const rechazada = await pedir(base, conTotal);
    expect(codigoDe(rechazada)).toBe('descuento_monto_en_la_liquidacion_invalido');

    const pedida = await pedir(base, { ...conTotal, montoEnLaLiquidacion: '3000.00' });
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    expect(await autorizar(base)).toMatchObject({ montoTotal: '3000.00', montoEnLaLiquidacion: '3000.00' });
  });
});
