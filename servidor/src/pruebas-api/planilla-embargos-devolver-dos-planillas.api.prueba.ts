/** PL-EMB-2c: cuota y total corregidos a la vez, y un tope por mes, con dos planillas aprobadas. */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { aprobarSemana, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
const RESPALDO = { documentoDeRespaldo: 'Oficio 48-2026', motivo: 'El oficio siempre lo dijo así' };

/** Dos semanas de marzo con Q100 cada una, y la orden corregida. */
async function corregida(nombre: string, pide: Record<string, unknown>): Promise<EmbargoRetenido> {
  const base = await prepararEmbargoRetenido(entorno, nombre, { montoTotal: '5000.00' });
  await aprobarSemana(base, 1);
  const ruta = `${RUTA_DE_DESCUENTOS}/${base.embargoId}/lo-que-pide`;
  const pedida = await base.cuenta.propietario.put(ruta, { ...pide, ...RESPALDO });
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
  const bandeja = await base.autorizador.get(`${BANDEJA}?estado=solicitada`);
  const [solicitud] = bandeja.cuerpo as Array<{ id: string }>;
  const resuelta = await base.autorizador.post(`${BANDEJA}/${solicitud!.id}/resolver`, {
    decision: 'autorizar',
    revisoElDocumento: true,
  });
  expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
  return base;
}

const devolvible = async (base: EmbargoRetenido) => {
  const respuesta = await base.cuenta.propietario.get('/api/planilla/embargos/retenido-de-mas');
  const lineas = respuesta.cuerpo.lineas as Array<{ devolvible: string }>;
  return lineas.map((linea) => linea.devolvible).sort();
};

describe('lo retenido de más en dos planillas', () => {
  it('con cuota y total corregidos a la vez, cada planilla devuelve lo que pasa de la cuota nueva', async () => {
    const base = await corregida('Cuota y total', { forma: 'cuota', cuota: '60.00', montoTotal: '200.00' });

    expect(await devolvible(base)).toEqual(['40.00', '40.00']);
  });

  it('con un tope por mes devuelve solo lo que pasa del mes', async () => {
    const base = await corregida('Tope por mes', { forma: 'monto_mensual', cuota: '150.00', montoTotal: '5000.00' });

    expect(await devolvible(base)).toEqual(['50.00']);
  });
});
