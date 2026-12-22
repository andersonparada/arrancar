/**
 * El puente de compras de inventario con una compra anterior al inicio de la empresa (CT-INV-a): entra una sola vez,
 * por su partida o por la apertura, y queda en cero al recibir. Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { devolver } from './soporte/escenario-de-notas.js';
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

describe('factura y nota de crédito anteriores al inicio, con la contabilidad desde el inicio de la empresa', () => {
  beforeAll(async () => {
    h = await prepararHechosDeInventarios(entorno, 'puenteinvnota');
    compra = await comprarAntesDelInicio(h.e, { conNota: true });
    await cerrarLaCarga(h.e);
  });

  it('el puente las lleva una sola vez: por su partida y no además por la apertura', async () => {
    expect(await h.saldo('puente')).toBe(80_000);
    expect(await lineasDeAperturaEn(h.cuentas.puente)).toBe(0);
    const apertura = await saldosDeInventarios(h, { fecha: '2025-12-31', proposito: 'apertura' });
    expect(apertura.lineas).toEqual([]);
  });

  it('llega a cero al recibir la mercadería y devolver lo que rebajó la nota', async () => {
    const entradaId = await recibirTodo();
    const devuelta = await devolver(h.e, {
      lineaId: compra.lineaDeLaNota!,
      entradaId,
      cantidad: '2',
      dias: 0,
    });
    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);

    expect(await h.saldo('puente')).toBe(0);
    expect(await h.hechosConError()).toEqual([]);
  });
});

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

    const { pendientes } = await saldosDeInventarios(h, { fecha: '2026-01-19', proposito: 'cuadratura' });

    expect(otra.lineaId).toBeDefined();
    expect(pendientes).toEqual([expect.stringContaining('la más antigua del 20/12/2025')]);
  });
});
