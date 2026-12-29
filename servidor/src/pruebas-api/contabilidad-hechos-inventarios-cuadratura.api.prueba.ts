/**
 * La cuadratura compara las cuentas de Inventarios aunque su auxiliar esté en cero (CT-INV-a): un saldo en el mayor sin
 * nada que lo respalde sale en la revisión del mes. Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { hallazgosDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { entrada } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'hechosinvcuadre');
});

const hallazgosDeInventarios = async () =>
  (
    await Promise.all(
      ['1.1 Inventario', '1.2 Compras', '1.6 Estimación'].map((c) => hallazgosDeLaCuenta(h.propietario, c)),
    )
  ).flat();

describe('auxiliar en cero contra mayor con saldo', () => {
  it('sin movimientos no hay hallazgos, aunque los demás tipos no tengan cuenta', async () => {
    expect(await hallazgosDeInventarios()).toEqual([]);
    const revision = await h.propietario.post(
      `/api/contabilidad/periodos/${HOY.slice(0, 4)}/${Number(HOY.slice(5, 7))}/revision`,
    );
    expect(JSON.stringify(revision.cuerpo)).not.toContain('Repuestos');
  });

  it('una entrada con causa «otra» sin compras pendientes deja el puente acreedor: hallazgo en su cuenta', async () => {
    const respuesta = await entrada(h.propietario, {
      bodegaId: h.e.bodegaId,
      fecha: HOY,
      causa: 'otra',
      renglones: [{ articuloId: h.e.articuloId, cantidad: '5', costoTotal: '50.00' }],
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(await h.saldo('puente')).toBe(-5_000);

    expect(await hallazgosDeLaCuenta(h.propietario, '1.2 Compras')).toHaveLength(1);
    expect(await hallazgosDeLaCuenta(h.propietario, '1.1 Inventario')).toEqual([]);
  });

  it('un tipo sin existencias con saldo en el mayor sale en su cuenta', async () => {
    const cuenta = await h.propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '1.9', nombre: 'Suministros', rubro: 'inventarios', esDeDetalle: true },
      ...{ naturaleza: 'deudora', tipo: 'balance', claseDeFlujo: 'operacion' },
    });
    await enlazar(h.propietario, 'inventario', { llave: 'suministros', cuentaId: cuenta.cuerpo.id });
    const manual = await h.propietario.post('/api/contabilidad/partidas', {
      tipo: 'diario',
      fecha: HOY,
      glosa: 'Suministros sin kardex',
      lineas: [
        { cuentaId: cuenta.cuerpo.id, debe: '10.00', haber: '0' },
        { cuentaId: h.cuentas.apertura, debe: '0', haber: '10.00' },
      ],
    });
    expect(manual.estado, JSON.stringify(manual.cuerpo)).toBe(201);
    const contabilizada = await h.propietario.post(`/api/contabilidad/partidas/${manual.cuerpo.id}/contabilizar`, {});
    expect(contabilizada.estado, JSON.stringify(contabilizada.cuerpo)).toBeLessThan(300);

    expect(await hallazgosDeLaCuenta(h.propietario, '1.9 Suministros')).toHaveLength(1);
  });
});
