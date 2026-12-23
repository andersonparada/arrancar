/**
 * CXC-1s, la bandeja completa: lo que no dice cómo se cobró, el límite de crédito, dos cargos de un mismo documento,
 * el aislamiento entre empresas y dos ingresos a la vez.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { prepararEscenarioDeVentas } from './soporte/escenario-de-ventas.js';
import { BANDEJA, porCobrar, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';

const s = usarEscenarioSinAuxiliar('sinauxbandeja');
const { facturar, deLaBandeja, ingresar, enCartera, anular, propietario } = s;

beforeAll(s.preparar);

const nota = (numero: string, documentoAfectadoId: string, total: string) => ({
  tipo: 'nota_de_credito',
  documentoAfectadoId,
  lineas: [{ conceptoDeIngresoId: s.escenario().conceptoId, total }],
  numero,
});

const saldos = async (documentoId: string) =>
  (await enCartera(documentoId))
    .filter((d: { clase: string }) => d.clase === 'cargo')
    .map((d: { saldo: string }) => d.saldo)
    .sort();

describe('lo que falta aclarar', () => {
  it('cuenta, con cantidad y monto, las facturas y notas que no dicen cómo se cobraron', async () => {
    const antes = (await propietario().get(`${BANDEJA}/por-aclarar`)).cuerpo;

    await facturar('P1', undefined);

    const despues = await propietario().get(`${BANDEJA}/por-aclarar`);
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(200);
    expect(despues.cuerpo.facturas.cantidad).toBe(antes.facturas.cantidad + 1);
    expect(Number(despues.cuerpo.facturas.monto) - Number(antes.facturas.monto)).toBe(1120);
  });
});

describe('límite de crédito al ingresar', () => {
  it('avisa sin bloquear cuando el cliente lo pasa', async () => {
    const id = await facturar('L1', [porCobrar('1120.00')]);
    await comoPropietario(
      `insert into cuentas_por_cobrar.condiciones_de_credito (cuenta_id, empresa_id, cliente_id, limite_de_credito)
       values ($1, $2, $3, 100)`,
      [s.escenario().cuenta.cuentaId, s.escenario().cuenta.empresaId, s.escenario().clienteId],
    );

    const respuesta = await ingresar(id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos).toEqual([expect.stringContaining('pasa su límite de crédito de Q100.00')]);
  });
});

describe('dos cargos de un mismo documento', () => {
  it('lo que vuelve al anular una nota se ingresa aparte y una nota posterior rebaja del más antiguo al más nuevo', async () => {
    const factura = await facturar('D1', [porCobrar('1120.00')]);
    const previa = await facturar('D2', [{ clase: 'rebaja_por_cobrar_sin_cartera', monto: '112.00' }], {
      ...nota('D2', factura, '112.00'),
    });
    await ingresar(factura);
    expect((await anular(previa)).estado).toBe(200);
    expect(await deLaBandeja(factura)).toEqual([expect.objectContaining({ saldo: '112.00' })]);
    await ingresar(factura);
    expect(await saldos(factura)).toEqual(['1008.00', '112.00']);

    await s.cartera(true);
    const posterior = await propietario().post('/api/libro-de-ventas/documentos', {
      ...nota('D3', factura, '1050.00'),
      clienteId: s.escenario().clienteId,
      serie: 'SC',
      fechaEmision: new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' }),
    });

    expect(posterior.estado, JSON.stringify(posterior.cuerpo)).toBe(201);
    expect(await saldos(factura)).toEqual(['0.00', '70.00']);
  });
});

describe('aislamiento y concurrencia', () => {
  it('otra empresa ni ve ni ingresa lo pendiente', async () => {
    const id = await facturar('I1', [porCobrar('1120.00')]);
    const otra = await prepararEscenarioDeVentas(s.entorno, 'sinauxotra', [
      'terceros',
      'libro-de-compras',
      'libro-de-ventas',
      'cuentas-por-cobrar',
    ]);
    await comoPropietario(
      'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
      [otra.cuenta.empresaId],
    );

    const lista = await otra.cuenta.propietario.get(BANDEJA);
    const ingreso = await otra.cuenta.propietario.post(`${BANDEJA}/ingresar`, {
      documentos: [{ documentoId: id, clase: 'por_cobrar_sin_cartera' }],
    });

    expect(lista.cuerpo).toEqual([]);
    expect(ingreso.cuerpo.error.codigo).toBe('sin_saldo_sin_cartera');
    expect(await deLaBandeja(id)).toHaveLength(1);
  });

  it('dos ingresos a la vez del mismo documento entran una sola vez', async () => {
    const id = await facturar('C1', [porCobrar('1120.00')]);

    const respuestas = await Promise.all([ingresar(id), ingresar(id)]);

    expect(respuestas.map((r) => r.estado === 200).filter(Boolean)).toHaveLength(1);
    expect(await enCartera(id)).toHaveLength(1);
  });

  it('si uno de los elegidos falla, no entra ninguno', async () => {
    const id = await facturar('T1', [porCobrar('1120.00')]);

    const respuesta = await propietario().post(`${BANDEJA}/ingresar`, {
      documentos: [
        { documentoId: id, clase: 'por_cobrar_sin_cartera' },
        { documentoId: crypto.randomUUID(), clase: 'por_cobrar_sin_cartera' },
      ],
    });

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect(await enCartera(id)).toEqual([]);
    expect(await deLaBandeja(id)).toHaveLength(1);
  });
});
