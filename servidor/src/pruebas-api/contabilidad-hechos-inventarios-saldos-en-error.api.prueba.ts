/**
 * Un saldo inicial corregido cambia de movimiento (CT-INV-a): con sus hechos en error, eliminarlo o corregirlo otra vez
 * espera a esa corrección, y al reprocesar no queda ninguna partida fantasma. Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { datosDeSaldoInicial, METODO, SALDOS_DE_INVENTARIO } from './soporte/escenario-de-saldos-de-inventario.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'hechosinvsaldoerr');
  expect((await h.propietario.post(METODO, { metodo: 'promedio_ponderado' })).estado).toBe(200);
  // Con Contabilidad en marcha antes del inicio de la empresa, la apertura no recoge el saldo: lleva partida.
  await fijarElInicioDeLaEmpresa(h.e.cuenta, '2026-09-01');
});

const CUENTAS = ['inventario', 'apertura', 'costo'] as const;

const quitarEnlaceDeApertura = () =>
  comoPropietario(`delete from contabilidad.enlaces where empresa_id = $1 and rol = 'apertura_por_regularizar'`, [
    h.e.cuenta.empresaId,
  ]);

const enlazarYReprocesar = async () => {
  await enlazar(h.propietario, 'apertura_por_regularizar', { cuentaId: h.cuentas.apertura });
  await reprocesar();
};

async function reprocesar(): Promise<void> {
  const reproceso = await h.propietario.post('/api/contabilidad/hechos/reprocesar', {});
  expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBeLessThan(300);
}

/** El saldo inicial de un artículo, que se registra, se corrige (cambia de id) y se elimina. */
async function saldoNuevo() {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const datos = (costo: string) => datosDeSaldoInicial({ articuloId, bodegaId: h.e.bodegaId }, '10', costo);
  const vigente = async (): Promise<string> =>
    (await h.propietario.get(SALDOS_DE_INVENTARIO)).cuerpo.saldos.find(
      (saldo: { articuloId: string }) => saldo.articuloId === articuloId,
    ).id;
  return {
    registrar: async (costo: string) => {
      expect((await h.propietario.post(SALDOS_DE_INVENTARIO, datos(costo))).estado).toBe(201);
    },
    corregir: async (costo: string) => {
      const respuesta = await h.propietario.put(`${SALDOS_DE_INVENTARIO}/${await vigente()}`, datos(costo));
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    },
    eliminar: async () => {
      const respuesta = await h.propietario.delete(`${SALDOS_DE_INVENTARIO}/${await vigente()}`);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
    },
  };
}

describe('saldo inicial con sus hechos en error', () => {
  it('registrado, corregido y eliminado sin enlace no deja saldo al reprocesar', async () => {
    const saldo = await saldoNuevo();
    await quitarEnlaceDeApertura();

    const cambio = await h.cambios([...CUENTAS], async () => {
      await saldo.registrar('200.00');
      await saldo.corregir('300.00');
      await saldo.eliminar();
      expect((await h.hechosConError()).map((hecho) => hecho.error_codigo).sort()).toEqual([
        'alta_por_contabilizar',
        'alta_por_contabilizar',
        'falta_enlace',
      ]);
      await enlazarYReprocesar();
    });

    expect(cambio).toEqual([0, 0, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('corregido dos veces, la segunda ya con el enlace, deja solo la última', async () => {
    const saldo = await saldoNuevo();
    await quitarEnlaceDeApertura();

    const cambio = await h.cambios([...CUENTAS], async () => {
      await saldo.registrar('200.00');
      await saldo.corregir('300.00');
      await enlazar(h.propietario, 'apertura_por_regularizar', { cuentaId: h.cuentas.apertura });
      await saldo.corregir('400.00');
      await reprocesar();
    });

    expect(cambio).toEqual([40_000, -40_000, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });
});
