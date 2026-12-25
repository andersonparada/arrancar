/**
 * CXC-DG-C: las salidas del dinero guardado sin el módulo Bancos: sus cifras, lo que no dejan pasar, su anulación y su
 * evento.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  contado,
  guardadoAl,
  prepararGuardado,
  reporte,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { P } from './ventas-y-cobros.soporte.js';

const SALIDAS = `/api/${P}/salidas-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let conceptoId: string;

const eventos: Array<{ nombre: string; datos: Record<string, unknown> }> = [];
const NOMBRES = [
  'cuentas-por-cobrar.salida_de_valores_registrada',
  'cuentas-por-cobrar.salida_de_valores_anulada',
] as const;
const dejarDeEscuchar = NOMBRES.map((nombre) =>
  busEventos.suscribir(nombre, (datos) => void eventos.push({ nombre, datos: datos as never })),
);

const ir = (fecha: string) => viajarA(fecha, [e.dueno, e.autoriza.cliente]);
const paraElDueno = { destino: 'dueno', entregadoA: 'Ana', motivo: 'Retiro' };
const salida = (efectivo: string, cambios: Record<string, unknown> = {}) =>
  e.dueno.post(SALIDAS, { ...paraElDueno, efectivo, ...cambios });
const boleta = (numero: string) => ({ destino: 'banco', banco: 'BI', cuenta: '01-22', boleta: numero });

async function dada(efectivo: string, cambios: Record<string, unknown> = {}) {
  const respuesta = await salida(efectivo, cambios);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

const efectivoAl = async (fecha: string) => (await guardadoAl(e, fecha)).efectivo;

async function conceptoDeGasto(): Promise<string> {
  const respuesta = await e.dueno.get(`/api/${P}/conceptos-de-caja`);
  return respuesta.cuerpo.find((concepto: { tipo: string }) => concepto.tipo === 'gasto').id;
}

async function preparar(nombre: string, modulos: string[], desde: string): Promise<void> {
  e = await prepararGuardado(entorno, { nombre, modulos, desde });
  conceptoId = await conceptoDeGasto();
}

const gasto = () => ({ destino: 'gasto', conceptoId, tipoDeComprobante: 'recibo', numeroDeComprobante: '45' });

afterAll(() => {
  dejarDeEscuchar.forEach((dejar) => dejar());
  vi.useRealTimers();
});

describe('salidas sin el módulo Bancos', () => {
  beforeAll(async () => {
    await preparar('SalidasSinBancos', ['terceros', 'cuentas-por-cobrar'], '2026-12-05');
    await contado(e, 5000);
  });

  it('da los conceptos de gasto y rechaza textos que la base no guarda al anular', async () => {
    const conceptos = (await e.dueno.get(`${SALIDAS}/conceptos`)).cuerpo;
    expect(conceptos).toContainEqual(expect.objectContaining({ id: conceptoId }));
    const anulada = await e.dueno.post(`${SALIDAS}/${crypto.randomUUID()}/anular`, { motivo: 'a\u0000b' });
    expect(anulada.estado).toBe(400);
    expect((await e.autoriza.cliente.get(`${SALIDAS}/conceptos`)).estado).toBe(403);
  });

  it('gasto, dueño y banco bajan el saldo, y no sale un centavo de más', async () => {
    await dada('300.00', gasto());
    const delDueno = await dada('700.00');
    await dada('1000.00', boleta('A-123 45'));
    expect(delDueno).toMatchObject({ numero: '2', estado: 'vigente', efectivo: '700.00' });
    expect(await efectivoAl('2026-12-05')).toBe('3000.00');
    const deMas = await salida('3000.01');
    expect(deMas.cuerpo.error).toMatchObject({
      codigo: 'efectivo_guardado_insuficiente',
      mensaje: 'No hay tanto efectivo guardado en esa fecha.',
    });
    await dada('3000.00');
    expect(await efectivoAl('2026-12-05')).toBe('0.00');
    const repetida = await salida('1.00', boleta('a12345'));
    expect(repetida.cuerpo.error.codigo).toBe('boleta_repetida');
  });

  it('con fecha anterior cuenta el menor saldo desde ese día', async () => {
    await ir('2026-12-07');
    await contado(e, 1000);
    await ir('2026-12-10');
    await dada('800.00');
    const atrasada = { fecha: '2026-12-07', motivo: 'Salió el 7' };
    expect((await salida('200.01', atrasada)).cuerpo.error.codigo).toBe('efectivo_guardado_insuficiente');
    await dada('200.00', atrasada);
    expect(await efectivoAl('2026-12-10')).toBe('0.00');
  });

  it('anular devuelve el dinero, con fecha de hoy, rastro, reporte y evento', async () => {
    await contado(e, 500);
    const una = await dada('500.00', gasto());
    eventos.length = 0;
    const anulada = await e.dueno.post(`${SALIDAS}/${una.id}/anular`, { motivo: 'No salió' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulado', fechaDeAnulacion: '2026-12-10' });
    expect(await efectivoAl('2026-12-10')).toBe('500.00');
    expect(eventos).toEqual([
      {
        nombre: 'cuentas-por-cobrar.salida_de_valores_anulada',
        datos: expect.objectContaining({
          ...{ salidaId: una.id, destino: 'gasto', efectivoCentavos: 50000, conceptoId },
          fechaDeAnulacion: '2026-12-10',
        }),
      },
    ]);
    const { movimientos } = (await reporte(e, '2026-12-10', '2026-12-10')).dineroGuardado;
    expect(movimientos).toContainEqual({ concepto: 'salida_anulada', medio: 'efectivo', monto: '500.00' });
    const rastro = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'cuentas-por-cobrar.salidas-de-valores' and registro_id = $1
       order by creado_en`,
      [una.id],
    );
    expect(rastro.map(({ accion }) => accion)).toEqual(['crear', 'anular']);
    const cambiarElMotivo = `update cuentas_por_cobrar.salidas_de_valores set motivo_de_anulacion = 'Otro' where id = $1`;
    await expect(comoPropietario(cambiarElMotivo, [una.id])).rejects.toThrow('se anota una sola vez');
  });

  it('el doble toque no duplica y dos salidas a la vez no sacan dos veces lo mismo', async () => {
    const claveDeIdempotencia = crypto.randomUUID();
    const primera = await dada('100.00', { claveDeIdempotencia });
    const otraVez = await dada('100.00', { claveDeIdempotencia });
    expect(otraVez.id).toBe(primera.id);
    expect(await efectivoAl('2026-12-10')).toBe('400.00');
    const juntas = await Promise.all([salida('300.00'), salida('300.00')]);
    expect(juntas.map(({ estado }) => estado).sort()).toEqual([201, 422]);
    expect(await efectivoAl('2026-12-10')).toBe('100.00');
  });

  it('un concepto que no es de esta empresa no existe', async () => {
    const respuesta = await salida('1.00', { ...gasto(), conceptoId: crypto.randomUUID() });
    expect(respuesta.estado).toBe(404);
  });

  it('lo que falla por otra cosa responde igual quepa o no el monto', async () => {
    const respuestas = async (cambios: Record<string, unknown>) => {
      const cabe = await salida('0.01', cambios);
      const noCabe = await salida('999999.00', cambios);
      return [cabe, noCabe].map(({ estado, cuerpo }) => ({ estado, codigo: cuerpo.error.codigo }));
    };
    const [cabe, noCabe] = await respuestas({ ...gasto(), conceptoId: crypto.randomUUID() });
    expect(cabe!.estado).toBe(404);
    expect(noCabe).toEqual(cabe);
    const conTexto = [
      { entregadoA: 'Ana\u0000' },
      { motivo: 'Retiro\ud800' },
      { ...gasto(), numeroDeComprobante: '4\u00005' },
    ];
    for (const cambios of conTexto) {
      const [uno, otro] = await respuestas(cambios);
      expect(uno!.estado, JSON.stringify(cambios)).toBe(400);
      expect(otro).toEqual(uno);
    }
  });

  it('antes del último conteo no se anota nada', async () => {
    await comoPropietario(
      `insert into cuentas_por_cobrar.conteos_de_valores
         (empresa_id, fecha, contado_en, efectivo_contado, efectivo_esperado, diferencia_de_efectivo)
       values ($1, '2026-12-10', now(), 100, 100, 0)`,
      [e.cuenta.empresaId],
    );
    const antes = await salida('10.00', { fecha: '2026-12-09' });
    expect(antes.cuerpo.error.codigo).toBe('dinero_ya_contado');
    await dada('10.00', { fecha: '2026-12-10' });
  });

  it('sin su permiso no se ven ni se saca dinero', async () => {
    const sinPermiso = e.autoriza.cliente;
    expect((await sinPermiso.get(SALIDAS)).estado).toBe(403);
    expect((await sinPermiso.post(SALIDAS, { ...paraElDueno, efectivo: '1.00' })).estado).toBe(403);
  });
});
