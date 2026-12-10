import { beforeEach, describe, expect, it } from 'vitest';
import { TipoAnteriorSinConfirmar, TipoDeCambioNoDisponible } from '../../../../core/monedas/dominio/errores.js';
import { MonedaDeLaCuentaDistinta } from '../../../dominio/errores-de-moneda.js';
import { TiposDeCambioFijos } from '../../../pruebas/dobles-de-moneda.js';
import { CUENTA, armarEntorno, nota, operador } from './soporte-de-pruebas-de-movimientos.js';

const tipos = new TiposDeCambioFijos({
  USD: { referencia: '7.64489' },
  EUR: { referencia: '8.5', fechaDelTipo: '2026-01-13', motivoDelAnterior: 'falta_publicacion' },
});
let casos: ReturnType<typeof armarEntorno>;

const enDolares = () => casos.registros.monedas.set(CUENTA, 'USD');

beforeEach(() => {
  tipos.consultas.length = 0;
  casos = armarEntorno({ tiposDeCambio: tipos });
});

describe('una nota en una cuenta en quetzales', () => {
  it('queda con tipo 1 y su mismo monto, sin consultar ningún tipo de cambio', async () => {
    const creada = await casos.crear.ejecutar(operador, nota());

    expect(creada).toMatchObject({
      moneda: 'GTQ',
      tipoDeCambio: '1',
      montoEnQuetzales: '100.00',
      fechaDelTipoDeCambio: null,
    });
    expect(tipos.consultas).toEqual([]);
  });
});

describe('una nota en una cuenta en dólares', () => {
  beforeEach(enDolares);

  it('guarda el tipo de la fecha y el equivalente en quetzales', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ monto: '100.00' }));

    expect(creada).toMatchObject({
      moneda: 'USD',
      tipoDeCambio: '7.64489',
      monto: '100.00',
      montoEnQuetzales: '764.49',
      fechaDelTipoDeCambio: '2026-01-15',
    });
    expect(tipos.consultas).toEqual([{ moneda: 'USD', fecha: '2026-01-15' }]);
  });

  it('no publica su evento a Contabilidad hasta MM-E: no asentaría dólares como quetzales', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ monto: '100.00' }));
    await casos.actualizar.ejecutar(operador, {
      movimientoId: creada.id,
      solicitud: nota({ monto: '200.00' }),
      esSaldoInicial: false,
    });

    expect(casos.publicador.publicados).toEqual([]);
  });

  it('el saldo de la cuenta sigue en dólares', async () => {
    await casos.crear.ejecutar(operador, nota({ monto: '100.00' }));

    expect(await casos.registros.saldoDe(CUENTA)).toBe('100.00');
  });

  it('sin tipo publicado en los 7 días, no registra', async () => {
    casos = armarEntorno({ tiposDeCambio: new TiposDeCambioFijos({}) });
    enDolares();

    await expect(casos.crear.ejecutar(operador, nota())).rejects.toThrow(TipoDeCambioNoDisponible);
  });

  it('corregir el monto vuelve a calcular el equivalente', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ monto: '100.00' }));

    const corregida = await casos.actualizar.ejecutar(operador, {
      movimientoId: creada.id,
      solicitud: nota({ monto: '200.00' }),
      esSaldoInicial: false,
    });

    expect(corregida).toMatchObject({ monto: '200.00', montoEnQuetzales: '1528.98', tipoDeCambio: '7.64489' });
  });

  it('corregir solo la referencia conserva el tipo y el equivalente con que se registró', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ monto: '100.00' }));
    tipos.consultas.length = 0;

    const corregida = await casos.actualizar.ejecutar(operador, {
      movimientoId: creada.id,
      solicitud: nota({ monto: '100.00', referencia: 'Boleta 999' }),
      esSaldoInicial: false,
    });

    expect(corregida).toMatchObject({ referencia: 'Boleta 999', montoEnQuetzales: '764.49' });
    expect(tipos.consultas).toEqual([]);
  });

  it('el inverso de una anulación deshace el mismo valor en quetzales, al mismo tipo del original', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ monto: '100.00' }));
    tipos.consultas.length = 0;

    await casos.anular.ejecutar(operador, { movimientoId: creada.id, motivo: 'Error', fecha: '2026-02-20' });

    const inverso = (await casos.registros.listar({})).find((m) => m.revierteAId === creada.id)!;
    expect(inverso).toMatchObject({
      tipo: 'debito',
      moneda: 'USD',
      tipoDeCambio: '7.64489',
      montoEnQuetzales: '764.49',
      fechaDelTipoDeCambio: '2026-01-15',
    });
    expect(tipos.consultas).toEqual([]);
  });
});

describe('el tipo anterior al de la fecha', () => {
  beforeEach(() => casos.registros.monedas.set(CUENTA, 'EUR'));

  it('pide confirmación si falta la publicación', async () => {
    await expect(casos.crear.ejecutar(operador, nota())).rejects.toThrow(TipoAnteriorSinConfirmar);
  });

  it('confirmado, usa el anterior, guarda su fecha y avisa', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ confirmarTipoAnterior: true }));

    expect(creada).toMatchObject({
      tipoDeCambio: '8.5',
      montoEnQuetzales: '850.00',
      fechaDelTipoDeCambio: '2026-01-13',
    });
    expect(creada.avisos).toEqual([expect.objectContaining({ codigo: 'tipo_de_cambio_anterior' })]);
  });
});

describe('las órdenes de otro módulo', () => {
  it('rechazan una cuenta en otra moneda que la esperada (por omisión, quetzales)', async () => {
    enDolares();

    await expect(casos.crear.ejecutar(operador, nota({ monedaEsperada: 'GTQ' }))).rejects.toThrow(
      MonedaDeLaCuentaDistinta,
    );
  });

  it('en una cuenta extranjera usan lo acordado: los quetzales que de verdad salieron y el tipo que resulta', async () => {
    enDolares();

    const creada = await casos.crear.ejecutar(
      operador,
      nota({ monedaEsperada: 'USD', acordado: { montoEnQuetzalesCentavos: 77_000 } }),
    );

    expect(creada).toMatchObject({
      moneda: 'USD',
      montoEnQuetzales: '770.00',
      tipoDeCambio: '7.7',
      fechaDelTipoDeCambio: null,
    });
    expect(tipos.consultas).toEqual([]);
  });

  it('en una cuenta extranjera sin lo acordado usan la referencia del día', async () => {
    enDolares();

    const creada = await casos.crear.ejecutar(operador, nota({ monedaEsperada: 'USD' }));

    expect(creada).toMatchObject({ tipoDeCambio: '7.64489', fechaDelTipoDeCambio: '2026-01-15' });
  });

  it('en una cuenta en quetzales ignoran el tipo acordado', async () => {
    const creada = await casos.crear.ejecutar(
      operador,
      nota({ monedaEsperada: 'GTQ', acordado: { tipoDeCambio: '7.7', montoEnQuetzalesCentavos: 77_000 } }),
    );

    expect(creada).toMatchObject({ moneda: 'GTQ', tipoDeCambio: '1', montoEnQuetzales: '100.00' });
  });
});
