import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, reabrirMes } from './soporte/escenario-de-cierres.js';
import { entrada, kardexDe, prepararKardex, salida, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let soloEligeYVe: ClienteApi;

const CAMBIAR = '/api/inventarios/metodo-de-costeo/cambiar';
const autorizacion = (cambios: Record<string, unknown> = {}) => ({
  metodo: 'peps',
  autorizacionSatNumero: 'SAT-2025-0042',
  autorizacionSatFecha: '2025-03-10',
  motivo: null,
  ...cambios,
});

beforeAll(async () => {
  e = await prepararKardex(entorno, 'metodocambio');
  soloEligeYVe = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Elige',
    apellidos: 'Metodo',
    permisos: ['inventarios.metodo-de-costeo.ver', 'inventarios.metodo-de-costeo.elegir'],
  });
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

const propietario = () => e.cuenta.propietario;
const renglon = (cantidad: string, costoTotal?: string) => [{ articuloId: e.articuloId, cantidad, costoTotal }];

describe('cambio de método con la autorización de la SAT (V-1)', () => {
  it('mientras ningún movimiento fije el método no se cambia: se elige', async () => {
    const respuesta = await propietario().post(CAMBIAR, autorizacion());
    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('metodo_sin_fijar');
  });

  it('con movimientos de julio: pide permiso propio y la autorización completa', async () => {
    const dar = (fecha: string, cantidad: string, costo: string) =>
      entrada(propietario(), { bodegaId: e.bodegaId, fecha, renglones: renglon(cantidad, costo) });
    await dar('2026-07-02', '100', '200.00');
    await dar('2026-07-03', '100', '400.00');
    const consumo = await salida(propietario(), e, {
      bodegaId: e.bodegaId,
      fecha: '2026-07-05',
      renglones: renglon('100'),
    });
    expect(consumo.cuerpo.renglones[0].costoTotal).toBe('300.00');

    expect((await soloEligeYVe.post(CAMBIAR, autorizacion())).estado).toBe(403);
    const sinNumero = await propietario().post(CAMBIAR, autorizacion({ autorizacionSatNumero: '' }));
    expect(sinNumero.estado).toBe(400);
    const futura = await propietario().post(CAMBIAR, autorizacion({ autorizacionSatFecha: '2099-01-01' }));
    expect(futura.cuerpo.error.codigo).toBe('cambio_de_metodo_sin_autorizacion');
    const igual = await propietario().post(CAMBIAR, autorizacion({ metodo: 'promedio_ponderado' }));
    expect(igual.cuerpo.error.codigo).toBe('metodo_sin_cambio');
  });

  it('con julio cerrado dice qué mes reabrir; reabierto, recalcula y deja el rastro', async () => {
    expect((await cerrarMes(propietario(), '2026-07-01')).estado).toBe(200);

    const rechazo = await propietario().post(CAMBIAR, autorizacion());
    expect(rechazo.estado).toBe(422);
    expect(rechazo.cuerpo.error).toMatchObject({
      codigo: 'cambio_de_metodo_con_meses_cerrados',
      detalles: { desde: '2026-01-01', meses: ['2026-07-01'] },
    });

    expect((await reabrirMes(propietario(), '2026-07-01')).estado).toBe(200);
    const cambio = await propietario().post(CAMBIAR, autorizacion({ motivo: 'Resolución 42' }));

    expect(cambio.estado).toBe(200);
    expect(cambio.cuerpo.articulosRecalculados).toBe(1);
    expect(cambio.cuerpo.historia[0]).toMatchObject({ metodo: 'peps', desde: '2026-01-01', fijado: true });
    const kardex = await kardexDe(propietario(), e.articuloId);
    const salidas = kardex.renglones.filter((r: { tipo: string }) => r.tipo === 'salida');
    expect(salidas.map((r: { costoTotal: string }) => r.costoTotal)).toEqual(['-200.00']);
    const [recalculo] = await comoPropietario<{
      causa: string;
      metodo_de_costeo_id: string;
      diferencia_de_costo: string;
    }>(
      `select causa, metodo_de_costeo_id, diferencia_de_costo::text from inventarios.recalculos where empresa_id = $1`,
      [e.cuenta.empresaId],
    );
    expect(recalculo).toMatchObject({ causa: 'cambio_de_metodo', diferencia_de_costo: '-100.00' });
    const cambios = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where empresa_id = $1 and recurso = 'inventarios.metodos-de-costeo' and accion = 'cambiar_metodo'`,
      [e.cuenta.empresaId],
    );
    expect(cambios).toEqual([{ motivo: 'Resolución 42' }]);
  });

  it('un segundo cambio con una autorización del mismo año se rechaza', async () => {
    const otro = await propietario().post(CAMBIAR, autorizacion({ metodo: 'promedio_ponderado' }));
    expect(otro.cuerpo.error.codigo).toBe('cambio_de_metodo_no_posterior');
  });
});
