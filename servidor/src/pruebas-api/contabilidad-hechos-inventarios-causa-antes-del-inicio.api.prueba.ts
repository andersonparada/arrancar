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

const INICIO = `${Number(HOY.slice(0, 4)) + 1}-01-01`;

const CASOS = [
  { causa: 'saldos_iniciales', usuario: 'causaantes', cuenta: 'apertura' },
  { causa: 'gasto', usuario: 'causaantesgasto', cuenta: 'gasto' },
] as const;

describe('carga preparada antes del inicio de la empresa', () => {
  it.each(CASOS)(
    'con la causa $causa, descartar y devolver llevan la fecha de efecto y el puente llega a cero',
    async ({ causa, usuario, cuenta }) => {
      const h = await prepararHechosDeInventarios(entorno, usuario, { inicioDeLaEmpresa: INICIO });
      const { lineaId } = await comprarAntesDelInicio(h.e);
      const saldos = async () => [await h.saldo('puente'), await h.saldo(cuenta)];
      expect(await saldos()).toEqual([100_000, 0]);

      await descartar(h, lineaId, causa);
      expect(await saldos()).toEqual([0, 100_000]);
      await devolver(h, lineaId);

      expect(await saldos()).toEqual([100_000, 0]);
      const fechas = await comoPropietario<{ fecha: string }>(
        `select distinct p.fecha::text as fecha from contabilidad.partidas p where p.empresa_id = $1`,
        [h.e.cuenta.empresaId],
      );
      expect(fechas).toEqual([{ fecha: INICIO }]);
    },
  );
});
