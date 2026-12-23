import { describe, expect, it } from 'vitest';
import {
  debitoDelRechazo,
  fechaDelRechazo,
  recibosDelCheque,
  destinoAlRechazar,
  exigirSalidaDeLaCaja,
} from './cheque-rechazado.js';
import type { Cobro } from './cobro.js';

const recibo = (cambios: Partial<Cobro> = {}): Cobro =>
  ({
    id: 'uno',
    medio: 'cheque',
    estado: 'vigente',
    fecha: '2026-03-10',
    movimientoId: null,
    montoCentavos: 10000,
    ...cambios,
  }) as Cobro;

describe('recibos que cubre el rechazo', () => {
  it('lleva los demás vigentes del mismo pago y deja fuera los que ya no lo están', () => {
    const pedido = recibo();
    const delPago = [pedido, recibo({ id: 'dos' }), recibo({ id: 'tres', estado: 'anulado' })];

    expect(recibosDelCheque(pedido, delPago).map(({ id }) => id)).toEqual(['uno', 'dos']);
  });

  it('es el mismo cheque con igual número y banco, sin mirar espacios sobrantes ni mayúsculas', () => {
    const pedido = recibo({ referencia: '8812', bancoDelCheque: 'Banco Industrial' });
    const delMismo = recibo({ id: 'dos', referencia: ' 8812 ', bancoDelCheque: 'BANCO  industrial' });

    expect(recibosDelCheque(pedido, [pedido, delMismo]).map(({ id }) => id)).toEqual(['uno', 'dos']);
  });

  it('dos cheques distintos de un mismo pago se rechazan por separado', () => {
    const pedido = recibo({ referencia: '8812', bancoDelCheque: 'Industrial' });
    const otroNumero = recibo({ id: 'dos', referencia: '8813', bancoDelCheque: 'Industrial' });
    const otroBanco = recibo({ id: 'tres', referencia: '8812', bancoDelCheque: 'Agromercantil' });
    const delPago = [pedido, otroNumero, otroBanco];

    for (const cheque of delPago) expect(recibosDelCheque(cheque, delPago)).toEqual([cheque]);
  });

  it('solo se rechaza un cheque vigente', () => {
    expect(() => recibosDelCheque(recibo({ medio: 'transferencia' }), [])).toThrow('cheque');
    expect(() => recibosDelCheque(recibo({ estado: 'rechazado' }), [])).toThrow('vigente');
  });
});

describe('fecha del rechazo', () => {
  it('es hoy si no se indica y no puede ser futura ni anterior al cobro', () => {
    expect(fechaDelRechazo([recibo()], undefined, '2026-03-20')).toBe('2026-03-20');
    expect(fechaDelRechazo([recibo()], '2026-03-10', '2026-03-20')).toBe('2026-03-10');
    expect(() => fechaDelRechazo([recibo()], '2026-03-09', '2026-03-20')).toThrow('2026-03-10');
    expect(() => fechaDelRechazo([recibo()], '2026-03-21', '2026-03-20')).toThrow('futura');
  });
});

describe('débito del banco', () => {
  const depositado = recibo({ movimientoId: 'mov' });

  it('un cheque depositado se debita en su misma cuenta, sin elegir nada, y necesita Bancos', () => {
    expect(debitoDelRechazo(depositado, {}, true)).toEqual({ tipo: 'del_movimiento', movimientoId: 'mov' });
    expect(() => debitoDelRechazo(depositado, { cuentaBancariaId: 'c' }, true)).toThrow('no elija otra');
    expect(() => debitoDelRechazo(depositado, { sinDebitoEnElBanco: true }, true)).toThrow('no elija otra');
    expect(() => debitoDelRechazo(depositado, {}, false)).toThrow('Bancos');
  });

  it('un cheque sin movimiento exige decir dónde lo debitaron o que no lo debitaron', () => {
    expect(debitoDelRechazo(recibo(), { cuentaBancariaId: 'c' }, true)).toEqual({
      tipo: 'de_la_cuenta',
      cuentaBancariaId: 'c',
    });
    expect(debitoDelRechazo(recibo(), { sinDebitoEnElBanco: true }, true)).toEqual({ tipo: 'sin_debito' });
    expect(() => debitoDelRechazo(recibo(), {}, true)).toThrow('Elija la cuenta');
    expect(() => debitoDelRechazo(recibo(), { cuentaBancariaId: 'c', sinDebitoEnElBanco: true }, true)).toThrow(
      'Elija la cuenta',
    );
  });

  it('sin Bancos se rechaza sin movimiento y no admite cuenta', () => {
    expect(debitoDelRechazo(recibo(), {}, false)).toEqual({ tipo: 'sin_debito' });
    expect(() => debitoDelRechazo(recibo(), { cuentaBancariaId: 'c' }, false)).toThrow('Bancos');
  });
});

describe('el cheque que puede seguir en la caja', () => {
  it('sin turno abierto con cheques suficientes no pregunta nada', () => {
    expect(() => exigirSalidaDeLaCaja(null, undefined)).not.toThrow();
  });

  it('con el turno abierto exige la respuesta y solo acepta que ya salió', () => {
    expect(() => exigirSalidaDeLaCaja('Ana', undefined)).toThrow('Ana');
    expect(() => exigirSalidaDeLaCaja('Ana', false)).toThrow('cierre el turno');
    expect(() => exigirSalidaDeLaCaja('Ana', true)).not.toThrow();
  });
});

describe('dónde estaba el dinero al rebotar', () => {
  const cobro = (cambios: Partial<Parameters<typeof destinoAlRechazar>[0]> = {}) => ({
    forma: 'caja' as const,
    medio: 'cheque' as const,
    movimientoId: null,
    depositoDeEfectivoId: null,
    ...cambios,
  });

  it('en el banco si entró por él, se depositó o lo debitaron', () => {
    expect(destinoAlRechazar(cobro({ forma: 'deposito', movimientoId: 'm' }), null)).toBe('banco');
    expect(destinoAlRechazar(cobro(), 'debito')).toBe('banco');
    expect(destinoAlRechazar(cobro({ forma: 'directo', depositoDeEfectivoId: 'd' }), null)).toBe('banco');
  });

  it('si no, el directo en valores por depositar y el de caja sin identificar', () => {
    expect(destinoAlRechazar(cobro({ forma: 'directo' }), null)).toBe('valores_por_depositar');
    expect(destinoAlRechazar(cobro(), null)).toBe('sin_identificar');
  });
});
