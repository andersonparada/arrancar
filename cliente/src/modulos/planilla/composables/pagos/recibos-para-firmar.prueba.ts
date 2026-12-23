import { describe, expect, it } from 'vitest';
import type { Pago, ReciboDelPago, Retiro } from '../../servicios/pagos.tipos';
import {
  elegirConstancia,
  elegirParaTodos,
  entregasPorMarcar,
  entregasPorPago,
  gruposParaFirmar,
  resumenDeEntregas,
  retirosDelCustodio,
  totalPendiente,
} from './recibos-para-firmar';

const recibo = (id: string, nombre: string, extra: Partial<ReciboDelPago> = {}): ReciboDelPago => ({
  reciboId: id,
  trabajadorId: `t${id}`,
  nombreDelTrabajador: nombre,
  monto: '100.00',
  vigente: true,
  entregadoEn: null,
  entregadoPor: null,
  constancia: null,
  ...extra,
});

const pago = (id: string, retiroId: string | null, recibos: ReciboDelPago[]): Pago =>
  ({ id, numero: 1, anio: 2026, forma: 'efectivo', estado: 'vigente', retiroId, recibos }) as Pago;

describe('retirosDelCustodio', () => {
  it('deja los abiertos que lleva este usuario', () => {
    const retiros = [
      { id: 'a', estado: 'abierto', custodioUsuarioId: 'u' },
      { id: 'b', estado: 'liquidado', custodioUsuarioId: 'u' },
      { id: 'c', estado: 'abierto', custodioUsuarioId: 'otro' },
    ] as Retiro[];
    expect(retirosDelCustodio(retiros, 'u').map((r) => r.id)).toEqual(['a']);
    expect(retirosDelCustodio(retiros, null)).toEqual([]);
  });
});

describe('gruposParaFirmar', () => {
  it('muestra a quien falta, por nombre, y no los pagos anulados ni de otros retiros', () => {
    const grupos = gruposParaFirmar(
      [
        pago('p1', 'r1', [
          recibo('2', 'Zoila'),
          recibo('1', 'Ana'),
          recibo('3', 'Beto', { entregadoEn: '2026-12-10' }),
        ]),
        { ...pago('p2', 'r1', [recibo('4', 'Luis')]), estado: 'anulado' },
        pago('p3', 'r9', [recibo('5', 'Otro')]),
        pago('p4', 'r1', [recibo('6', 'Listo', { entregadoEn: '2026-12-10' })]),
      ],
      new Set(['r1']),
    );
    expect(grupos).toHaveLength(1);
    expect(grupos[0]!.pendientes.map((r) => r.nombreDelTrabajador)).toEqual(['Ana', 'Zoila']);
    expect(grupos[0]!.entregados).toBe(1);
    expect(totalPendiente(grupos)).toBe(2);
  });
});

describe('entregasPorMarcar', () => {
  const retiro = { id: 'r1', estado: 'abierto', custodioUsuarioId: 'u' } as Retiro;
  const pagos = [pago('p1', 'r1', [recibo('1', 'Ana'), recibo('2', 'Beto')])];

  it('cuenta lo que falta solo para el custodio, con permiso y con el retiro abierto', () => {
    expect(entregasPorMarcar(retiro, pagos, { usuarioId: 'u', pagar: true })).toBe(2);
    expect(entregasPorMarcar(retiro, pagos, { usuarioId: 'otro', pagar: true })).toBe(0);
    expect(entregasPorMarcar(retiro, pagos, { usuarioId: 'u', pagar: false })).toBe(0);
    expect(entregasPorMarcar({ ...retiro, estado: 'liquidado' }, pagos, { usuarioId: 'u', pagar: true })).toBe(0);
  });
});

describe('constancias', () => {
  const grupos = gruposParaFirmar([pago('p1', 'r1', [recibo('1', 'Ana'), recibo('2', 'Beto')])], new Set(['r1']));

  it('tocar la misma constancia la quita y otra la cambia', () => {
    const una = elegirConstancia({}, { reciboId: '1', constancia: 'firma' });
    expect(una).toEqual({ '1': 'firma' });
    expect(elegirConstancia(una, { reciboId: '1', constancia: 'firma' })).toEqual({});
    expect(elegirConstancia(una, { reciboId: '1', constancia: 'huella' })).toEqual({ '1': 'huella' });
  });

  it('elegir para todos y mandar solo lo elegido por pago', () => {
    expect(elegirParaTodos(grupos, 'firma')).toEqual({ '1': 'firma', '2': 'firma' });
    expect(entregasPorPago(grupos, { '2': 'huella' })).toEqual([
      { pagoId: 'p1', entregas: [{ reciboId: '2', constancia: 'huella' }] },
    ]);
    expect(entregasPorPago(grupos, {})).toEqual([]);
  });

  it('el resumen cuenta firmas y huellas', () => {
    expect(resumenDeEntregas({ '1': 'firma', '2': 'huella', '3': 'firma' })).toContain('2 firmaron y 1 puso huella');
    expect(resumenDeEntregas({ '1': 'firma' })).toContain('1 entrega');
  });
});
