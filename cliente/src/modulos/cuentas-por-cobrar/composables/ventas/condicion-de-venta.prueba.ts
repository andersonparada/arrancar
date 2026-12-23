import { describe, expect, it } from 'vitest';
import {
  admiteAnticipo,
  admitePedido,
  condicionesDisponibles,
  ELECCION_DE_CONTADO,
  llevaPagos,
  problemaDeLaCondicion,
  resumenDeLaCondicion,
  textoDelBoton,
  type CuentaDeLaVenta,
  type EleccionDeCondicion,
} from './condicion-de-venta';

const permisos = { puedeFiar: true, cartera: true, esDirecta: false, cajaEncendida: true, pedidos: true };
const directaSinCaja = { ...permisos, esDirecta: true, cajaEncendida: false };
const directaConCaja = { ...permisos, esDirecta: true };
const enMonto = (centavos: number) => `Q${centavos / 100}`;
const cuenta = (eleccion: Partial<EleccionDeCondicion>, resto: Partial<CuentaDeLaVenta> = {}): CuentaDeLaVenta => ({
  eleccion: { ...ELECCION_DE_CONTADO, ...eleccion },
  total: 10000,
  pagado: 0,
  conCliente: true,
  ...resto,
});

describe('condición de la venta', () => {
  it('ofrece solo lo que se permite', () => {
    expect(condicionesDisponibles(permisos)).toEqual(['contado', 'credito', 'mixto']);
    expect(condicionesDisponibles({ ...permisos, puedeFiar: false })).toEqual(['contado']);
    expect(admiteAnticipo(permisos)).toBe(true);
    expect(admiteAnticipo({ ...permisos, cartera: false })).toBe(false);
  });

  it('en la venta directa con la caja apagada vale todo; encendida, solo fiar sin recibir dinero', () => {
    expect(condicionesDisponibles(directaSinCaja)).toEqual(['contado', 'credito', 'mixto']);
    expect(admiteAnticipo(directaSinCaja)).toBe(true);
    expect(admitePedido(directaSinCaja, 'contado')).toBe(true);
    expect(condicionesDisponibles(directaConCaja)).toEqual(['credito']);
    expect(admiteAnticipo(directaConCaja)).toBe(false);
    expect(admitePedido(directaConCaja, 'contado')).toBe(false);
    expect(admitePedido(directaConCaja, 'credito')).toBe(true);
  });

  it('sin pedidos habilitados no se ofrece tomarlo', () => {
    expect(admitePedido({ ...permisos, pedidos: false }, 'contado')).toBe(false);
  });

  it('pide pagos según la condición y el pedido', () => {
    expect(llevaPagos(cuenta({}).eleccion)).toBe(true);
    expect(llevaPagos(cuenta({ condicion: 'credito' }).eleccion)).toBe(false);
    expect(llevaPagos(cuenta({ esPedido: true }).eleccion)).toBe(false);
    expect(llevaPagos(cuenta({ esPedido: true, dejaAnticipo: true }).eleccion)).toBe(true);
  });

  it('exige cliente al fiar o anticipar, y un pago parcial válido', () => {
    expect(problemaDeLaCondicion(cuenta({ condicion: 'credito' }, { conCliente: false }))).toContain('cliente');
    expect(problemaDeLaCondicion(cuenta({ esPedido: true }, { conCliente: false }))).toBeNull();
    expect(problemaDeLaCondicion(cuenta({ condicion: 'mixto' }))).toContain('cuánto paga');
    expect(problemaDeLaCondicion(cuenta({ condicion: 'mixto' }, { pagado: 10000 }))).toContain('menos que el total');
    expect(problemaDeLaCondicion(cuenta({ condicion: 'mixto' }, { pagado: 500 }))).toBeNull();
    const anticipo = { esPedido: true, dejaAnticipo: true };
    expect(problemaDeLaCondicion(cuenta(anticipo))).toContain('anticipo');
    expect(problemaDeLaCondicion(cuenta(anticipo, { pagado: 20000 }))).toContain('pasar del total');
  });

  it('dice qué va a pasar', () => {
    expect(resumenDeLaCondicion(cuenta({}), enMonto)).toEqual([]);
    expect(resumenDeLaCondicion(cuenta({ condicion: 'mixto' }, { pagado: 4000 }), enMonto)).toEqual([
      'El cliente quedará debiendo Q60.',
    ]);
    expect(resumenDeLaCondicion(cuenta({ esPedido: true }, { pagado: 4000 }), enMonto)[1]).toBe(
      'Al entregar se cobran Q60.',
    );
    expect(textoDelBoton(cuenta({ esPedido: true }).eleccion, 0, 'Q0')).toBe('Registrar pedido');
    expect(textoDelBoton(cuenta({ condicion: 'credito' }).eleccion, 0, 'Q0')).toBe('Vender al crédito');
    expect(textoDelBoton(ELECCION_DE_CONTADO, 100, 'Q1')).toBe('Cobrar Q1');
  });
});
