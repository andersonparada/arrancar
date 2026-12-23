/**
 * La causa del descarte en una carga preparada antes del inicio de la empresa (INV-5d): la partida del descarte y la de
 * la devolución llevan la fecha de efecto, como la compra. Con la base real.
 */
import { describe, expect, it } from 'vitest';
import { descartar, devolver } from './soporte/escenario-de-causa-del-descarte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { prepararHechosDeInventarios } from './soporte/escenario-de-hechos-de-inventarios.js';
import { comprarAntesDelInicio } from './soporte/escenario-de-puente-de-inventarios.js';

const entorno = usarEntornoApi();

describe('carga preparada antes del inicio de la empresa', () => {
  it('el descarte y la devolución llevan la fecha de efecto, como la compra: el puente llega a cero', async () => {
    const inicio = `${Number(HOY.slice(0, 4)) + 1}-01-01`;
    const h = await prepararHechosDeInventarios(entorno, 'causaantes', { inicioDeLaEmpresa: inicio });
    const { lineaId } = await comprarAntesDelInicio(h.e);
    expect(await h.saldo('puente')).toBe(100_000);

    await descartar(h, lineaId, 'saldos_iniciales');
    expect([await h.saldo('puente'), await h.saldo('apertura')]).toEqual([0, 100_000]);
    await devolver(h, lineaId);

    expect([await h.saldo('puente'), await h.saldo('apertura')]).toEqual([100_000, 0]);
    const fechas = await comoPropietario<{ fecha: string }>(
      `select distinct p.fecha::text as fecha from contabilidad.partidas p where p.empresa_id = $1`,
      [h.e.cuenta.empresaId],
    );
    expect(fechas).toEqual([{ fecha: inicio }]);
  });
});
