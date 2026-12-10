/**
 * MM-B2: las órdenes de otros módulos con moneda y el reparto por concepto en dólares (diseño de Multimoneda §7.2 punto 6 y §9.1).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import '../modulos/core/contratos/bancos.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { BancosEnDolares, HOY } from './soporte/bancos-en-dolares.js';

const entorno = usarEntornoApi();
let e: BancosEnDolares;

beforeAll(async () => {
  e = await BancosEnDolares.preparar(entorno, 'bmmo');
});

afterAll(() => e?.limpiar());

describe('las órdenes de otros módulos', () => {
  const origen = () => ({ modulo: 'cuentas-por-pagar', documentoId: crypto.randomUUID() });
  const pago = (centavos: number) => [{ claveDeSistema: 'pago_a_proveedor' as const, montoCentavos: centavos }];
  const emitir = (chequeraId: string, datos: Record<string, unknown> = {}) =>
    mediador.enviar(e.operador, 'bancos.emitir_cheque_de_origen', {
      origen: origen(),
      chequeraId,
      fecha: HOY,
      montoCentavos: 10000,
      beneficiario: 'Proveedor S.A.',
      noNegociable: true,
      conceptos: pago(10000),
      ...datos,
    });

  it('rechazan una cuenta en dólares si no declaran la moneda que esperan', async () => {
    const cuenta = await e.cuentaConDolares();

    await expect(emitir(cuenta.chequeraId)).rejects.toMatchObject({ codigo: 'moneda_de_la_cuenta_distinta' });
  });

  it('en una cuenta en dólares usan la referencia del día y responden la moneda con que quedó', async () => {
    const cuenta = await e.cuentaConDolares();

    const respuesta = await emitir(cuenta.chequeraId, { monedaEsperada: 'USD' });

    expect(respuesta).toMatchObject({ moneda: 'USD', montoEnQuetzalesCentavos: 75000 });
    expect(Number(respuesta.tipoDeCambio)).toBe(7.5);
  });

  it('usan lo acordado con el banco: los quetzales que de verdad salieron', async () => {
    const cuenta = await e.cuentaConDolares();

    const respuesta = await mediador.enviar(e.operador, 'bancos.registrar_nota_de_origen', {
      origen: origen(),
      cuentaBancariaId: cuenta.id,
      tipo: 'debito',
      fecha: HOY,
      montoCentavos: 10000,
      beneficiario: 'Proveedor S.A.',
      conceptos: pago(10000),
      monedaEsperada: 'USD',
      montoEnQuetzalesCentavos: 77000,
    });

    expect(respuesta).toMatchObject({ moneda: 'USD', montoEnQuetzalesCentavos: 77000 });
    expect(Number(respuesta.tipoDeCambio)).toBe(7.7);
  });

  it('con dos conceptos reparten el equivalente en quetzales por el mayor residuo', async () => {
    const cuenta = await e.cuentaConDolares();

    const respuesta = await emitir(cuenta.chequeraId, {
      monedaEsperada: 'USD',
      montoCentavos: 10001,
      conceptos: [
        { claveDeSistema: 'pago_a_proveedor', montoCentavos: 3333 },
        { claveDeSistema: 'pago_a_proveedor_de_activo', montoCentavos: 6668 },
      ],
    });

    const lineas = await comoPropietario<{ monto: string; monto_en_quetzales: string }>(
      'select monto::text, monto_en_quetzales::text from bancos.desglose_de_movimientos where movimiento_id = $1 order by monto',
      [respuesta.movimientoId],
    );
    expect(lineas.map((l) => l.monto)).toEqual(['33.33', '66.68']);
    expect(lineas.reduce((suma, l) => suma + Number(l.monto_en_quetzales), 0)).toBeCloseTo(750.08, 2);
    expect(lineas.map((l) => l.monto_en_quetzales)).toEqual(['249.98', '500.10']);
  });

  it('los medios de pago traen la moneda de cada cuenta', async () => {
    const cuenta = await e.cuentaConDolares();

    const medios = await mediador.enviar(e.operador, 'bancos.medios_de_pago', { fecha: HOY });

    expect(medios.cuentas.find((c) => c.cuentaBancariaId === cuenta.id)).toMatchObject({ moneda: 'USD' });
  });
});

describe('ligar una nota de crédito existente al documento de otro módulo', () => {
  const ligar = (movimientoId: string) =>
    mediador.enviar(e.operador, 'bancos.ligar_nota_de_credito_al_origen', {
      origen: { modulo: 'cuentas-por-pagar', documentoId: crypto.randomUUID() },
      movimientoId,
    });

  it('rechaza una nota de una cuenta en dólares: no mezcla su monto con quetzales', async () => {
    const cuenta = await e.cuentaEn('USD');
    const nota = await e.nota(cuenta.id);

    await expect(ligar(nota.cuerpo.id as string)).rejects.toMatchObject({ codigo: 'moneda_de_la_cuenta_distinta' });
  });

  it('liga una nota de una cuenta en quetzales', async () => {
    const cuenta = await e.cuentaEn('GTQ');
    const nota = await e.nota(cuenta.id);

    await expect(ligar(nota.cuerpo.id as string)).resolves.toEqual({ cuentaBancariaId: cuenta.id });
  });
});
