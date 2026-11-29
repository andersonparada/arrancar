import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  crearArticulo,
  entrada,
  kardexDe,
  prepararKardex,
  salida,
  type EscenarioDeKardex,
} from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'metodocambioconc');
});

afterAll(async () => {
  // Tras pasar a promedio las capas quedan en cero por diseño (§3.3): el cuadre de capas no aplica a este caso.
  const problemas = await cuadreDelKardex(e.cuenta.empresaId);
  expect(problemas.filter((texto) => !texto.startsWith('capas del artículo'))).toEqual([]);
});

describe('cambio de método a la vez que un registro (§3.3)', () => {
  it('una salida de un artículo sin movimientos desde el cambio queda costeada con el método nuevo (promedio) aunque se registre a la vez', async () => {
    const propietario = e.cuenta.propietario;
    expect((await propietario.post('/api/inventarios/metodo-de-costeo', { metodo: 'peps' })).estado).toBe(200);
    const dar = (articuloId: string, fecha: string, costoTotal: string) =>
      entrada(propietario, { bodegaId: e.bodegaId, fecha, renglones: [{ articuloId, cantidad: '100', costoTotal }] });
    await dar(e.articuloId, '2026-07-02', '200.00');
    const nuevo = await crearArticulo(propietario, e.referencias);
    await dar(nuevo, '2025-12-01', '200.00');
    await dar(nuevo, '2025-12-02', '400.00');

    const [cambio, consumo] = await Promise.all([
      propietario.post('/api/inventarios/metodo-de-costeo/cambiar', {
        metodo: 'promedio_ponderado',
        autorizacionSatNumero: 'SAT-2025-0099',
        autorizacionSatFecha: '2025-03-10',
        motivo: null,
      }),
      salida(propietario, e, {
        bodegaId: e.bodegaId,
        fecha: '2026-06-01',
        renglones: [{ articuloId: nuevo, cantidad: '100' }],
      }),
    ]);

    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);
    expect(consumo.estado).toBe(201);
    const kardex = await kardexDe(propietario, nuevo);
    const salidas = kardex.renglones.filter((r: { tipo: string }) => r.tipo === 'salida');
    expect(salidas.map((r: { costoTotal: string }) => r.costoTotal)).toEqual(['-300.00']);
  });
});
