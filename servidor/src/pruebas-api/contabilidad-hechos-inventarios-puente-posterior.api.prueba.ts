/**
 * El puente de compras de inventario cuando la contabilidad inicia meses después que la empresa (CT-INV-a): la compra
 * anterior la recoge la apertura una sola vez y queda en cero al recibir. Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import {
  cerrarLaCarga,
  comprarAntesDelInicio,
  lineasDeAperturaEn,
  saldosDeInventarios,
} from './soporte/escenario-de-puente-de-inventarios.js';
import { recibir, renglonDeRecepcion } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;
let compra: Awaited<ReturnType<typeof comprarAntesDelInicio>>;

async function recibirTodo(): Promise<string> {
  const renglon = renglonDeRecepcion(h.e, compra.lineaId, { cantidad: '10', monto: '1000.00' });
  const respuesta = await recibir(h.e, [renglon], { fecha: HOY });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.documentos[0].renglones[0].movimientoId as string;
}

describe('contabilidad que inicia meses después que la empresa', () => {
  beforeAll(async () => {
    h = await prepararHechosDeInventarios(entorno, 'puenteinvmeses', {
      inicio: { fecha: '2026-07-01', caso: 'posterior' },
      antesDeIniciar: async (e) => {
        compra = await comprarAntesDelInicio(e);
        await cerrarLaCarga(e);
      },
    });
    const puente = await h.propietario.put('/api/contabilidad/enlaces/puente_de_apertura', {
      llave: null,
      cuentaId: h.cuentas.apertura,
    });
    expect(puente.estado, JSON.stringify(puente.cuerpo)).toBe(200);
    const armadas = await h.propietario.post('/api/contabilidad/inicio/aperturas', null);
    expect(armadas.estado, JSON.stringify(armadas.cuerpo)).toBe(200);
  });

  it('la apertura recoge la compra una vez y el puente llega a cero al recibir', async () => {
    expect(await h.saldo('puente')).toBe(100_000);
    expect(await lineasDeAperturaEn(h.cuentas.puente)).toBe(1);

    await recibirTodo();

    expect(await h.saldo('puente')).toBe(0);
  });

  it('el aviso de compras sin recibir cuenta desde la emisión y no desde la fecha de efecto', async () => {
    const otra = await comprarAntesDelInicio(h.e);

    const { pendientes } = await saldosDeInventarios(h, { fecha: '2026-01-20', proposito: 'cuadratura' });

    expect(otra.lineaId).toBeDefined();
    expect(pendientes).toEqual([expect.stringContaining('la más antigua del 20/12/2025')]);
  });
});
