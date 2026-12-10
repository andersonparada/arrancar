import { beforeEach, describe, expect, it } from 'vitest';
import {
  MontoDestinoNoCoincide,
  MontoDestinoObligatorio,
  TipoRealDistintoDeLaReferencia,
} from '../../../dominio/errores-de-moneda.js';
import { DESTINO, ORIGEN, armarEntorno, operador, solicitud } from './soporte-de-pruebas-de-transferencias.js';

let casos: Awaited<ReturnType<typeof armarEntorno>>;

beforeEach(async () => {
  casos = await armarEntorno();
});

const notaDe = async (id: string) => (await casos.movimientos.listar({})).find((nota) => nota.id === id)!;

describe('entre cuentas en quetzales', () => {
  it('queda sin diferencial y con lo que entra igual a lo que sale', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud());

    expect(registrada).toMatchObject({
      monedaOrigen: 'GTQ',
      monedaDestino: 'GTQ',
      monto: '100.00',
      montoDestino: '100.00',
      diferencialEnQuetzales: '0.00',
    });
  });
});

describe('de dólares a quetzales (venta de divisas)', () => {
  beforeEach(() => casos.movimientos.monedas.set(ORIGEN, 'USD'));

  it('la pata en dólares va a la referencia del día y el diferencial es lo que sobró o faltó', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud({ monto: '100.00', montoDestino: '760.00' }));

    expect(registrada).toMatchObject({
      monedaOrigen: 'USD',
      monedaDestino: 'GTQ',
      monto: '100.00',
      montoDestino: '760.00',
      diferencialEnQuetzales: '10.00',
    });
    expect(await notaDe(registrada.movimientoOrigenId)).toMatchObject({
      tipo: 'debito',
      moneda: 'USD',
      monto: '100.00',
      tipoDeCambio: '7.5',
      montoEnQuetzales: '750.00',
      fechaDelTipoDeCambio: '2026-01-15',
    });
    expect(await notaDe(registrada.movimientoDestinoId)).toMatchObject({
      tipo: 'credito',
      moneda: 'GTQ',
      monto: '760.00',
      tipoDeCambio: '1',
      montoEnQuetzales: '760.00',
    });
  });

  it('exige lo que entró a la cuenta destino', async () => {
    await expect(casos.registrar.ejecutar(operador, solicitud())).rejects.toThrow(MontoDestinoObligatorio);
  });

  it('si lo escrito se aleja más del 2 % de la referencia, pide confirmación', async () => {
    const lejos = solicitud({ monto: '100.00', montoDestino: '700.00' });

    await expect(casos.registrar.ejecutar(operador, lejos)).rejects.toThrow(TipoRealDistintoDeLaReferencia);
    const registrada = await casos.registrar.ejecutar(operador, { ...lejos, confirmarDiferencia: true });
    expect(registrada.diferencialEnQuetzales).toBe('-50.00');
  });

  it('el saldo de cada cuenta cambia en su moneda', async () => {
    await casos.registrar.ejecutar(operador, solicitud({ monto: '100.00', montoDestino: '760.00' }));

    expect(await casos.movimientos.saldoDe(ORIGEN)).toBe('900.00');
    expect(await casos.movimientos.saldoDe(DESTINO)).toBe('760.00');
  });

  it('anularla anula sus dos patas con los mismos equivalentes', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud({ monto: '100.00', montoDestino: '760.00' }));

    await casos.anular.ejecutar(operador, { transferenciaId: registrada.id, motivo: 'Error' });

    const inversos = (await casos.movimientos.listar({})).filter((nota) => nota.revierteAId !== null);
    expect(inversos).toHaveLength(2);
    expect(inversos.find((nota) => nota.cuentaBancariaId === ORIGEN)).toMatchObject({
      tipo: 'credito',
      moneda: 'USD',
      tipoDeCambio: '7.5',
      montoEnQuetzales: '750.00',
    });
    expect(inversos.find((nota) => nota.cuentaBancariaId === DESTINO)).toMatchObject({
      tipo: 'debito',
      montoEnQuetzales: '760.00',
    });
  });
});

describe('los eventos para Contabilidad de una transferencia en divisas', () => {
  beforeEach(() => casos.movimientos.monedas.set(ORIGEN, 'USD'));

  it('no se publican al registrarla, anularla ni eliminarla (esperan a MM-E)', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud({ monto: '100.00', montoDestino: '760.00' }));
    await casos.anular.ejecutar(operador, { transferenciaId: registrada.id, motivo: 'Error' });
    const otra = await casos.registrar.ejecutar(operador, solicitud({ monto: '100.00', montoDestino: '760.00' }));
    await casos.eliminar.ejecutar(operador, { transferenciaId: otra.id, motivo: 'Error' });

    expect(casos.publicador.publicados).toEqual([]);
  });
});

describe('entre dos cuentas de la misma moneda extranjera', () => {
  beforeEach(() => {
    casos.movimientos.monedas.set(ORIGEN, 'USD');
    casos.movimientos.monedas.set(DESTINO, 'USD');
  });

  it('las dos patas van al mismo tipo, sin diferencial', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud({ monto: '100.00' }));

    expect(registrada).toMatchObject({ montoDestino: '100.00', diferencialEnQuetzales: '0.00' });
    expect((await notaDe(registrada.movimientoOrigenId)).montoEnQuetzales).toBe('750.00');
    expect((await notaDe(registrada.movimientoDestinoId)).montoEnQuetzales).toBe('750.00');
  });

  it('lo que entra debe ser igual a lo que sale', async () => {
    await expect(casos.registrar.ejecutar(operador, solicitud({ montoDestino: '99.00' }))).rejects.toThrow(
      MontoDestinoNoCoincide,
    );
  });
});

describe('entre dos monedas extranjeras distintas', () => {
  it('cada pata va a su referencia y el diferencial es la diferencia de los equivalentes', async () => {
    casos.movimientos.monedas.set(ORIGEN, 'USD');
    casos.movimientos.monedas.set(DESTINO, 'EUR');

    const registrada = await casos.registrar.ejecutar(operador, solicitud({ monto: '100.00', montoDestino: '88.00' }));

    expect(registrada.diferencialEnQuetzales).toBe('-2.00');
    expect((await notaDe(registrada.movimientoDestinoId)).montoEnQuetzales).toBe('748.00');
  });
});
