/**
 * CXC-6d D: corregir un saldo inicial cambia su id, así que la retención que ya estaba anotada se reconoce por su
 * historia: la misma se rechaza, la parecida avisa y la pendiente se puede usar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import {
  cargarSaldo,
  fijarElInicio,
  RUTA_DE_SALDOS_DE_CLIENTES,
  solicitudDeSaldo,
} from './soporte/escenario-de-saldos-de-clientes.js';
import { RUTA_RETENCIONES } from './soporte/escenario-de-retenciones-de-venta.js';

const PARECIDA = 'Este cliente ya tiene una retención parecida sin descontar';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cxcretrepetida');
  await fijarElInicio(e.escenario.cuenta);
});

const saldo = (cambios: Record<string, unknown>) => solicitudDeSaldo(e.clienteId, { serie: null, ...cambios });
const cargar = (cambios: Record<string, unknown>) => cargarSaldo(e.propietario, saldo(cambios));
const corregir = async (id: string, cambios: Record<string, unknown>) => {
  const respuesta = await e.propietario.put(`${RUTA_DE_SALDOS_DE_CLIENTES}/${id}`, saldo(cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo.id as string;
};
const isr = (cargoId: string) => ({ cargoId, regla: 'isr_opcional_simplificado', base: '10000.00', monto: '500.00' });
const soloRetenciones = (extra: Record<string, unknown>) =>
  e.cobrar({ forma: 'solo_retenciones', aplicaciones: [], ...extra });

/** Informa la retención al cobrar y anula ese cobro: queda anotada y sin descontar. */
async function dejarPendiente(cargoId: string): Promise<void> {
  const cobro = await soloRetenciones({ retencionesNuevas: [isr(cargoId)] });
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  const anulado = await e.propietario.post(`${RUTA_DE_CARTERA}/cobros/${cobro.cuerpo.id}/anular`, { motivo: 'Mal' });
  expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);
}

const pendientes = async (referencia: string) =>
  (await e.propietario.get(`${RUTA_RETENCIONES}?clienteId=${e.clienteId}`)).cuerpo.filter(
    (r: { referenciaDeSaldoInicial: string | null; cobroId: string | null }) =>
      r.referenciaDeSaldoInicial === referencia && r.cobroId === null,
  ) as Array<{ id: string }>;

describe('la retención ya anotada de un saldo que se corrigió', () => {
  it('no se informa otra igual; la pendiente se descuenta y el crédito queda una sola vez', async () => {
    const original = await cargar({ numero: '700' });
    await dejarPendiente(original);
    const id = await corregir(original, { numero: '700', saldoPendiente: '11000.00' });

    const antecedentes = await e.propietario.get(
      `${RUTA_DE_CARTERA}/retenciones-de-cobros/antecedentes?clienteId=${e.clienteId}`,
    );
    expect(antecedentes.cuerpo, JSON.stringify(antecedentes.cuerpo)).toContainEqual(
      expect.objectContaining({ tipoDelDocumento: 'factura', fechaDelDocumento: '2025-11-15', anulado: true }),
    );
    const repetida = await soloRetenciones({ retencionesNuevas: [isr(id)] });
    expect(repetida.cuerpo.error, JSON.stringify(repetida.cuerpo)).toMatchObject({
      codigo: 'retencion_repetida',
      mensaje:
        'Ya está anotada y sin descontar: elíjala en la lista. Si está mal escrita, anúlela primero en Libro de ventas.',
    });

    const [libre] = await pendientes('700');
    const usada = await soloRetenciones({ retenciones: [{ retencionId: libre!.id, cargoId: id }] });
    expect(usada.estado, JSON.stringify(usada.cuerpo)).toBe(201);
    expect((await e.documento(id)).saldo).toBe('10500.00');
    expect(await pendientes('700')).toEqual([]);
  });

  it('con otro tipo de documento o con el número corregido, avisa y la acepta', async () => {
    const original = await cargar({ numero: '5' });
    await dejarPendiente(original);
    const nota = await cargar({ numero: '5', tipo: 'nota_de_debito' });
    const deLaNota = await soloRetenciones({ retencionesNuevas: [isr(nota)] });
    expect(deLaNota.estado, JSON.stringify(deLaNota.cuerpo)).toBe(201);
    expect(deLaNota.cuerpo.avisos.join(' ')).toContain(PARECIDA);

    const corregido = await corregir(original, { numero: '6' });
    const conOtroNumero = await soloRetenciones({ retencionesNuevas: [isr(corregido)] });
    expect(conOtroNumero.estado, JSON.stringify(conOtroNumero.cuerpo)).toBe(201);
    expect(conOtroNumero.cuerpo.avisos.join(' ')).toContain(`${PARECIDA} (5, Q500.00)`);
  });
});
