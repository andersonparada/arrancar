/**
 * LC-DP-11 (QA-21, punto 12): el saldo inicial de bodega anotado antes de iniciar la contabilidad no queda como caso de
 * «Hechos sin partida» después de cerrar la carga: la apertura ya lo trae. Con la base real.
 */
import { describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { enlazar, prepararHechosDeInventarios } from './soporte/escenario-de-hechos-de-inventarios.js';
import { cerrarLaCarga } from './soporte/escenario-de-puente-de-inventarios.js';
import { cargarSaldoInicial, datosDeSaldoInicial, METODO } from './soporte/escenario-de-saldos-de-inventario.js';

const entorno = usarEntornoApi();

describe('saldo inicial de bodega anotado antes de iniciar la contabilidad', () => {
  it('armada la apertura sin Inventarios, se dice como faltante y no se da por resuelto', async () => {
    const h = await prepararHechosDeInventarios(entorno, 'saldosininventarios', {
      antesDeIniciar: async (e) => {
        expect((await e.cuenta.propietario.post(METODO, { metodo: 'promedio_ponderado' })).estado).toBe(200);
        await cargarSaldoInicial(e.cuenta.propietario, datosDeSaldoInicial(e, '10', '500.00'));
      },
    });
    const puente = await crearCuentaDeDetalle(h.propietario, { codigo: '1.8', nombre: 'Puente de apertura' });
    expect((await enlazar(h.propietario, 'puente_de_apertura', { cuentaId: puente })).estado).toBe(200);
    const { cuentaId, empresaId } = h.e.cuenta;
    const modulo = `/api/plataforma/cuentas/${cuentaId}/modulos/inventarios`;
    expect((await entorno.soporte.delete(modulo)).estado).toBeLessThan(300);

    await cerrarLaCarga(h.e);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
    expect((await entorno.soporte.put(modulo)).estado).toBeLessThan(300);

    const informe = await h.propietario.get('/api/contabilidad/reportes/hechos-sin-partida');
    expect(informe.cuerpo, JSON.stringify(informe.cuerpo)).toMatchObject({
      ...{ esperanLaApertura: 0, saldosFueraDeLaApertura: 1 },
    });

    // Lo que dice el aviso: con Inventarios activo, reabrir la carga inicial y cerrarla otra vez lo mete.
    const carga = `/api/empresas/${empresaId}/carga-inicial`;
    expect((await h.e.cuenta.propietario.post(`${carga}/reabrir`, { motivo: 'Corregir' })).estado).toBe(200);
    await cerrarLaCarga(h.e);
    const despues = await h.propietario.get('/api/contabilidad/reportes/hechos-sin-partida');
    expect(despues.cuerpo, JSON.stringify(despues.cuerpo)).toMatchObject({
      ...{ saldosFueraDeLaApertura: 0, avisoDeSaldosFuera: null },
    });
  });

  it('al cerrar la carga se da por resuelto y no cuenta como pendiente', async () => {
    const h = await prepararHechosDeInventarios(entorno, 'saldoantesdecontar', {
      antesDeIniciar: async (e) => {
        expect((await e.cuenta.propietario.post(METODO, { metodo: 'promedio_ponderado' })).estado).toBe(200);
        await cargarSaldoInicial(e.cuenta.propietario, datosDeSaldoInicial(e, '10', '500.00'));
      },
    });
    const sinPartida = async () => {
      const informe = await h.propietario.get('/api/contabilidad/reportes/hechos-sin-partida');
      expect(informe.estado, JSON.stringify(informe.cuerpo)).toBe(200);
      return informe.cuerpo;
    };
    expect(await sinPartida()).toMatchObject({
      ...{ total: 0, elementos: [], esperanLaApertura: 1 },
      ...{ cargaCerrada: false, saldosFueraDeLaApertura: 0 },
    });

    const puente = await crearCuentaDeDetalle(h.propietario, { codigo: '1.8', nombre: 'Puente de apertura' });
    expect((await enlazar(h.propietario, 'puente_de_apertura', { cuentaId: puente })).estado).toBe(200);
    await cerrarLaCarga(h.e);

    expect(await sinPartida()).toMatchObject({ total: 0, esperanLaApertura: 0, saldosFueraDeLaApertura: 0 });
  });
});
