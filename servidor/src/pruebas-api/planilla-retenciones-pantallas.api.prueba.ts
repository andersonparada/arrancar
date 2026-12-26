/** PL-EMB-1, paso 10: lo que las pantallas preguntan antes de actuar: cuánto se libera, a quién se entrega y por qué frena. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import {
  lineaEnLaLista,
  prepararLineaFrenada,
  registrarSobreLoRetenido,
  type LineaFrenada,
} from './planilla-embargos-liberacion.soporte.js';
import { usuarioDeRetenciones } from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();
let base: LineaFrenada;
let x: ClienteApi;

beforeAll(async () => {
  base = await prepararLineaFrenada(entorno, 'Pantallas de retenciones');
  x = base.cuenta.propietario;
});

const posible = (resolucionId: string, cliente = x) =>
  cliente.get(
    `/api/planilla/descuentos/${base.embargoId}/liberaciones/posible` +
      `?resolucionId=${resolucionId}&lineaDeReciboId=${base.linea.id}`,
  );

describe('cuánto se puede pedir liberar', () => {
  it('con una resolución que no nombra a la otra orden, nada; con una que la nombra, lo de la línea', async () => {
    const sinNombrar = await registrarLevantamiento(x, base.embargoId, {
      tipo: 'sobre_lo_retenido',
      destinoDeLoRetenido: 'entregar_al_acreedor',
      firmeza: null,
    });
    expect((await posible(sinNombrar)).cuerpo).toEqual({ maximo: '0.00' });

    const conLaOtra = await registrarSobreLoRetenido(x, base);
    const respuesta = await posible(conLaOtra);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toEqual({ maximo: base.linea.monto });
  });
});

const queLiberan = async (): Promise<string[]> => {
  const url = `/api/planilla/descuentos/${base.embargoId}/liberaciones/resoluciones?lineaDeReciboId=${base.linea.id}`;
  const respuesta = await x.get(url);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.resolucionIds as string[];
};

describe('a quién se entrega y qué frena', () => {
  it('dice el receptor sin dejar escribirlo y niega a quien no puede pagar o no ve embargos', async () => {
    const destino = await x.get(`/api/planilla/retenciones/destino?descuentoId=${base.embargoId}`);
    expect(destino.estado, JSON.stringify(destino.cuerpo)).toBe(200);
    expect(destino.cuerpo).toMatchObject({ entrega: expect.any(String), receptor: expect.any(String) });

    const sinEmbargos = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Ciega',
      permisos: ['planilla.retenciones.pagar', 'planilla.montos.ver'],
    });
    const soloVe = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Mira',
      permisos: ['planilla.retenciones.ver', 'planilla.embargos.ver'],
    });
    const url = `/api/planilla/retenciones/destino?descuentoId=${base.embargoId}`;
    expect((await sinEmbargos.get(url)).estado).toBe(404);
    expect((await soloVe.get(url)).estado).toBe(403);
  });

  it('una orden de no pagar se dice como motivo del freno y no se ofrece para liberar', async () => {
    expect((await lineaEnLaLista(x, base.linea.id)).frenos).not.toContain('no_pagar');
    const antes = await queLiberan();
    const noPagar = await registrarLevantamiento(x, base.embargoId, {
      tipo: 'no_pagar',
      destinoDeLoRetenido: null,
      firmeza: null,
    });

    expect((await lineaEnLaLista(x, base.linea.id)).frenos).toContain('no_pagar');
    // Las del mismo día siguen sirviendo, como en la base; la de no pagar, nunca.
    expect(await queLiberan()).toEqual(antes);
    expect(antes).not.toContain(noPagar);
  });
});
