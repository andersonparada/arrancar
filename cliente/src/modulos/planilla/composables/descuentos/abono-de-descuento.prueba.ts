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
  textoDeLaConstancia,
  type PermisosDeAbonos,
} from './abono-de-descuento';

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
    expect(sePuedeAbonar(descuento(), permisos({ bancosActivo: true }))).toBe(false);
    expect(sePuedeAbonar(descuento({ estado: 'terminado' }), permisos())).toBe(false);
    expect(sePuedeAbonar(descuento({ saldo: '0.00' }), permisos())).toBe(false);
  });

  it('pide monto, quién recibió y motivo con mensajes que dicen cómo corregir', () => {
    const vacio = abonoNuevo(descuento(), 'Ana');
    const errores = erroresDeAbono({ ...vacio, motivo: '' });
    expect(Object.keys(errores).sort()).toEqual(['monto', 'motivo', 'recibidoPor']);
    expect(erroresDeAbono({ ...vacio, monto: '150,50', recibidoPor: 'Luis Pérez' })).toEqual({});
    expect(erroresDeAbono({ ...vacio, monto: '0', recibidoPor: 'Luis' }).monto).toBeDefined();
    expect(erroresDeAbono({ ...vacio, monto: '10', recibidoPor: 'Lu' }).recibidoPor).toBeDefined();
  });

  it('manda el monto con punto, la fecha vacía como nula y los textos sin espacios', () => {
    const edicion = { ...abonoNuevo(descuento(), 'Ana'), monto: ' 150,5 ', recibidoPor: ' Luis ' };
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
});
