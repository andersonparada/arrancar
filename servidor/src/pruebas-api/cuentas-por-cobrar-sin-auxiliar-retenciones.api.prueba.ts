/**
 * CXC-1s: la retención es de la factura, no de un cargo. Con dos cargos del mismo documento (lo que volvió a la bandeja
 * se ingresó aparte) se descuenta de cualquiera donde quepa entera.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import { porCobrar, RUTA, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';

const RETENCIONES = '/api/libro-de-ventas/retenciones';
const s = usarEscenarioSinAuxiliar('sinauxreten');
const { facturar, ingresar, enCartera, propietario } = s;

beforeAll(async () => {
  await s.preparar();
  await hacerAgenteElCliente(s.escenario(), { agenteDeRetencionIva: 'otro' });
});

/** Factura de Q11,200 con retención esperada de Q180 y Q11,020 por cobrar. */
const grande = (numero: string) =>
  facturar(numero, [porCobrar('11020.00')], {
    lineas: [{ conceptoDeIngresoId: s.escenario().conceptoId, total: '11200.00' }],
  });

const retencionesDe = (documentoId: string) =>
  comoPropietario<{ id: string }>(
    `select id from libro_de_ventas.retenciones_recibidas where documento_id = $1 and estado = 'vigente'
     order by creado_en`,
    [documentoId],
  );
const informar = async (documentoId: string, monto: string, regla = 'iva_otro_agente') => {
  const respuesta = await propietario().post(RETENCIONES, { documentoId, regla, base: '10000.00', monto });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.resultado.id as string;
};
const anularRetencion = (id: string) => propietario().post(`${RETENCIONES}/${id}/anular`, { motivo: 'Prueba' });

const descontar = (retenciones: { retencionId: string; cargoId?: string }[]) =>
  propietario().post(`${RUTA}/cobros`, {
    clienteId: s.escenario().clienteId,
    forma: 'solo_retenciones',
    fecha: HOY,
    retenciones,
  });

const saldos = async (documentoId: string) => {
  const cargos = (await enCartera(documentoId)).filter((d: { estado: string }) => d.estado === 'vigente');
  return new Map<string, string>(cargos.map((d: { id: string; saldo: string }) => [d.id, d.saldo]));
};

/**
 * Deja dos cargos: el primero con `libre` por cobrar y el segundo con los Q180 de la retención anulada.
 * @returns el documento y los ids de sus cargos, del más antiguo al más nuevo.
 */
async function conDosCargos(numero: string, libre: string) {
  const id = await grande(numero);
  await ingresar(id);
  const [primero] = await enCartera(id);
  const cobrado = (11020 - Number(libre)).toFixed(2);
  if (Number(cobrado) > 0) await s.cobrar(primero.id, cobrado);
  const [retencion] = await retencionesDe(id);
  const anulada = await anularRetencion(retencion!.id);
  expect(anulada.cuerpo.avisos).toContain('Quedan Q180.00 por ingresar en «Por cobrar sin cartera».');
  await ingresar(id);
  const cargos = [...(await saldos(id)).entries()].sort(([, a]) => (a === '180.00' ? 1 : -1));
  return { id, primero: primero.id as string, segundo: cargos.find(([c]) => c !== primero.id)![0] };
}

describe('retención con dos cargos de la misma factura', () => {
  it('con el primero en cero va al segundo, con y sin decir el cargo', async () => {
    for (const [numero, conCargo] of [
      ['R1', false],
      ['R2', true],
    ] as const) {
      const { id, primero, segundo } = await conDosCargos(numero, '0');
      const retencionId = await informar(id, '180.00');

      const respuesta = await descontar([{ retencionId, ...(conCargo ? { cargoId: segundo } : {}) }]);

      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
      expect(await saldos(id)).toEqual(
        new Map([
          [primero, '0.00'],
          [segundo, '0.00'],
        ]),
      );
    }
  });

  it('con saldo en los dos va al más antiguo, o al que se diga', async () => {
    const uno = await conDosCargos('R3', '500.00');
    await descontar([{ retencionId: await informar(uno.id, '180.00') }]);
    const otro = await conDosCargos('R4', '500.00');
    await descontar([{ retencionId: await informar(otro.id, '180.00'), cargoId: otro.segundo }]);

    expect((await saldos(uno.id)).get(uno.primero)).toBe('320.00');
    expect((await saldos(uno.id)).get(uno.segundo)).toBe('180.00');
    expect((await saldos(otro.id)).get(otro.primero)).toBe('500.00');
    expect((await saldos(otro.id)).get(otro.segundo)).toBe('0.00');
  });

  it('dos retenciones en un cobro se reparten donde cada una cabe entera', async () => {
    const { id, primero, segundo } = await conDosCargos('R5', '100.00');
    const retenciones = [
      { retencionId: await informar(id, '100.00', 'iva_sector_publico') },
      { retencionId: await informar(id, '100.00', 'isr_opcional_simplificado') },
    ];

    const respuesta = await descontar(retenciones);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect((await saldos(id)).get(primero)).toBe('0.00');
    expect((await saldos(id)).get(segundo)).toBe('80.00');
  });

  it('si no cabe entera en ninguno lo dice y da la salida; si no cabe ni en la suma, el rechazo de siempre', async () => {
    const { id } = await conDosCargos('R6', '80.00');

    const enLaSuma = await descontar([{ retencionId: await informar(id, '200.00', 'iva_sector_publico') }]);
    const niEnLaSuma = await descontar([{ retencionId: await informar(id, '300.00', 'isr_opcional_simplificado') }]);

    expect(enLaSuma.cuerpo.error.codigo, JSON.stringify(enLaSuma.cuerpo)).toBe('retencion_no_cabe_en_un_cargo');
    expect(enLaSuma.cuerpo.error.mensaje).toContain('La retención de Q200.00 no cabe completa en ninguno');
    expect(niEnLaSuma.cuerpo.error.codigo).toBe('retencion_excede_el_saldo');
  });

  it('el cargo pedido tiene que ser vigente, de esa factura y de ese cliente', async () => {
    const { id, segundo } = await conDosCargos('R7', '500.00');
    const retencionId = await informar(id, '100.00');
    const ajena = await grande('R8');
    await ingresar(ajena);
    const otro = await registrarCliente(s.escenario().cuenta, 'Otro cliente');
    const deOtro = await facturar('R9', [porCobrar('1120.00')], { clienteId: otro.clienteId });
    await ingresar(deOtro);
    await comoPropietario(
      `update cuentas_por_cobrar.documentos set estado = 'anulado', anulado_en = now(), anulado_por = creado_por,
       motivo_de_anulacion = 'Prueba' where id = $1`,
      [segundo],
    );
    const cargosAjenos = [...(await saldos(ajena)).keys(), ...(await saldos(deOtro)).keys(), segundo];

    for (const cargoId of cargosAjenos) {
      const respuesta = await descontar([{ retencionId, cargoId }]);
      expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('retencion_sin_cargo_en_la_cartera');
    }
  });
});
