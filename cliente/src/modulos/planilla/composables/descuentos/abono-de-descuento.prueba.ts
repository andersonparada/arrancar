import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Abono, Descuento } from '../../servicios/descuentos.tipos';
import {
  abonoNuevo,
  datosDelAbono,
  erroresDeAbono,
  llevaAbonos,
  ordenarAbonos,
  resumenDelAbono,
  sePuedeAbonar,
  type PermisosDeAbonos,
} from './abono-de-descuento';
import { firmasDeLaConstancia, sePuedeImprimirLaConstancia, textoDeLaConstancia } from './constancia-de-abono';

beforeEach(() => setActivePinia(createPinia()));

const descuento = (cambios: Partial<Descuento> = {}): Descuento =>
  ({
    id: 'd1',
    clase: 'anticipo',
    estado: 'vigente',
    montoTotal: '500.00',
    saldo: '400.00',
    ...cambios,
  }) as Descuento;

const permisos = (cambios: Partial<PermisosDeAbonos> = {}): PermisosDeAbonos => ({
  verMontos: true,
  abonar: true,
  bancosActivo: false,
  ...cambios,
});

const plano = (texto: string): string => texto.replace(/\s/g, ' ');

const abono = (cambios: Partial<Abono> = {}): Abono => ({
  id: 'a1',
  descuentoId: 'd1',
  tipo: 'abono',
  forma: 'efectivo',
  fecha: '2026-12-10',
  movimientoId: null,
  monto: '150.00',
  motivo: 'Devolución en efectivo',
  recibidoPor: 'Luis',
  terminoElDescuento: false,
  estado: 'vigente',
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  registradoPor: 'u1',
  ...cambios,
});

describe('abonos de un descuento', () => {
  it('solo los anticipos y las deudas con monto total llevan abonos, para quien ve montos', () => {
    expect(llevaAbonos(descuento(), permisos())).toBe(true);
    expect(llevaAbonos(descuento({ clase: 'deuda_con_el_patrono' }), permisos())).toBe(true);
    expect(llevaAbonos(descuento({ clase: 'embargo_comun' }), permisos())).toBe(false);
    expect(llevaAbonos(descuento({ montoTotal: null }), permisos())).toBe(false);
    expect(llevaAbonos(descuento(), permisos({ verMontos: false }))).toBe(false);
  });

  it('se abona con permiso, descuento vigente con saldo y sin Bancos activo', () => {
    expect(sePuedeAbonar(descuento(), permisos())).toBe(true);
    expect(sePuedeAbonar(descuento(), permisos({ abonar: false }))).toBe(false);
    expect(sePuedeAbonar(descuento(), permisos({ bancosActivo: true }))).toBe(true);
    expect(sePuedeAbonar(descuento({ estado: 'terminado' }), permisos())).toBe(false);
    expect(sePuedeAbonar(descuento({ saldo: '0.00' }), permisos())).toBe(false);
  });

  it('pide monto, quién recibió y motivo con mensajes que dicen cómo corregir', () => {
    const vacio = abonoNuevo(descuento(), 'Ana');
    const errores = erroresDeAbono({ ...vacio, motivo: '' });
    expect(Object.keys(errores).sort()).toEqual(['monto', 'motivo', 'recibidoPor']);
    expect(erroresDeAbono({ ...vacio, monto: '150.50', recibidoPor: 'Luis Pérez' })).toEqual({});
    expect(erroresDeAbono({ ...vacio, monto: '0', recibidoPor: 'Luis' }).monto).toBeDefined();
    expect(erroresDeAbono({ ...vacio, monto: '10', recibidoPor: 'Lu' }).recibidoPor).toBeDefined();
  });

  it('manda el monto con punto, la fecha vacía como nula y los textos sin espacios', () => {
    const edicion = { ...abonoNuevo(descuento(), 'Ana'), monto: ' 150.5 ', recibidoPor: ' Luis ' };
    expect(datosDelAbono(edicion)).toEqual({
      monto: '150.5',
      fecha: null,
      recibidoPor: 'Luis',
      motivo: 'Devolución en efectivo',
    });
  });

  it('el resumen dice el saldo antes y después, y cuándo se termina de pagar', () => {
    const base = { ...abonoNuevo(descuento(), 'Ana'), recibidoPor: 'Luis' };
    const parcial = plano(resumenDelAbono({ ...base, monto: '150' }));
    expect(parcial).toContain('de Q 400.00 a Q 250.00');
    expect(parcial).toContain('volver a calcularse');
    const total = resumenDelAbono({ ...base, monto: '400' });
    expect(total).toContain('se cierra sin perdonar nada');
  });

  it('ordena los vigentes primero, del más reciente al más antiguo, y los anulados al final', () => {
    const lista = [
      abono({ id: 'a', fecha: '2026-12-01' }),
      abono({ id: 'b', fecha: '2026-12-09', estado: 'anulado' }),
      abono({ id: 'c', fecha: '2026-12-05' }),
    ];
    expect(ordenarAbonos(lista).map((a) => a.id)).toEqual(['c', 'a', 'b']);
  });

  it('la constancia dice quién devolvió, cuánto, de qué y quién recibió', () => {
    const lineas = textoDeLaConstancia({ abono: abono(), descuento: descuento(), persona: 'Ana' });
    expect(lineas[0]).toContain('Ana');
    expect(plano(lineas[0]!)).toContain('Q 150.00');
    expect(lineas[0]).toContain('anticipo de salario');
    expect(lineas[2]).toContain('Luis');
  });

  it('un abono mayor que el saldo es un error en el monto, antes de confirmar', () => {
    const edicion = { ...abonoNuevo(descuento({ saldo: '100.00' }), 'Ana'), monto: '150', recibidoPor: 'Luis' };
    expect(erroresDeAbono(edicion).monto).toContain('Es más de lo que debe');
    expect(erroresDeAbono({ ...edicion, monto: '100' })).not.toHaveProperty('monto');
  });

  it('el resumen recuerda registrar el abono antes de aprobar la próxima planilla', () => {
    const edicion = { ...abonoNuevo(descuento(), 'Ana'), monto: '50', recibidoPor: 'Luis' };
    expect(resumenDelAbono(edicion)).toContain('antes de aprobar la próxima planilla');
  });

  it('la constancia lleva firma o huella de quien entregó y firma de quien recibió', () => {
    expect(firmasDeLaConstancia({ persona: 'Ana', conTestigo: false })).toEqual([
      'Entregó (firma o huella): Ana',
      'Recibió (firma)',
    ]);
  });

  it('la línea del testigo solo sale si la empresa la pide', () => {
    const firmas = firmasDeLaConstancia({ persona: 'Ana', conTestigo: true });
    expect(firmas).toHaveLength(3);
    expect(firmas[2]).toContain('Testigo (firma a ruego)');
  });

  it('no se imprime sin nombre ni un abono anulado', () => {
    expect(sePuedeImprimirLaConstancia(abono(), 'Ana')).toBe(true);
    expect(sePuedeImprimirLaConstancia(abono(), '  ')).toBe(false);
    expect(sePuedeImprimirLaConstancia(abono({ estado: 'anulado' }), 'Ana')).toBe(false);
  });
});

describe('abono por depósito (Bancos activo)', () => {
  const deposito = () => ({
    ...abonoNuevo(descuento(), 'Ana', { porDeposito: true }),
    monto: '50',
  });

  it('pide la cuenta donde entró el depósito y no quién recibió', () => {
    expect(Object.keys(erroresDeAbono(deposito()))).toEqual(['cuentaBancariaId']);
    expect(erroresDeAbono({ ...deposito(), cuentaBancariaId: 'c1' })).toEqual({});
  });

  it('manda la cuenta y la boleta, y el resumen habla del depósito sin constancia', () => {
    const edicion = { ...deposito(), cuentaBancariaId: 'c1', referencia: ' 123 ' };
    expect(datosDelAbono(edicion)).toMatchObject({ cuentaBancariaId: 'c1', referencia: '123', monto: '50' });
    expect(datosDelAbono(edicion)).not.toHaveProperty('recibidoPor');
    const resumen = plano(resumenDelAbono(edicion, 'Monetaria'));
    expect(resumen).toContain('depósito en Monetaria');
    expect(resumen).not.toContain('constancia');
  });

  it('sin número de boleta no manda la llave', () => {
    const datos = datosDelAbono({ ...deposito(), cuentaBancariaId: 'c1', referencia: '  ' });
    expect(Object.keys(datos).sort()).toEqual(['cuentaBancariaId', 'fecha', 'monto', 'motivo']);
  });
});
