import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { SaldoInicialDelCiclo } from '../../servicios/carga-inicial.api';
import {
  cargadoAparte,
  datosDeSaldo,
  faltaParaGuardar,
  renglonesDeEdicion,
  resumenDeGuardado,
  seOfreceElSaldo,
  totalEscrito,
  type EdicionDeSaldo,
} from './edicion-de-saldo';

const rubro = (id: string, nombre: string, activo = true) => ({ id, nombre, activo, orden: 1 });
const renglon = (nombre: string, monto: string, inactivo = false) => ({ rubroId: nombre, nombre, monto, inactivo });
const edicion = (cambios: Partial<EdicionDeSaldo> = {}): EdicionDeSaldo => ({
  abierta: true,
  modo: 'cargar',
  fechaDeCorte: '2026-12-31',
  renglones: [renglon('Abonos', '1,500.00'), renglon('Fletes', ''), renglon('Semilla', '0')],
  motivo: '',
  ...cambios,
});
const lectura = (cambios: Partial<SaldoInicialDelCiclo> = {}): SaldoInicialDelCiclo => ({
  ...{ cicloId: 'c', fechaDeInicio: '2027-01-01', corteEsperado: '2026-12-31', saldo: null },
  ...{ comprasAnteriores: [], impedimento: null },
  resumenDeCompras: { ciclo: { cantidad: 0, total: '0.00' }, bolsa: { cantidad: 0, total: '0.00' } },
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('los renglones de lo ya gastado', () => {
  it('uno por rubro activo, por nombre, y los inactivos solo si ya traen monto', () => {
    const rubros = [rubro('s', 'Semilla'), rubro('a', 'Abonos'), rubro('v', 'Viejo', false), rubro('o', 'Otro', false)];
    const saldo = {
      ...{ fechaDeCorte: '2026-12-31', total: '5.00' },
      renglones: [{ rubroId: 'v', rubroNombre: 'Viejo', monto: '5.00' }],
    };

    expect(renglonesDeEdicion(rubros, saldo).map((r) => [r.nombre, r.monto, r.inactivo])).toEqual([
      ['Abonos', '', false],
      ['Semilla', '', false],
      ['Viejo', '5.00', true],
    ]);
  });

  it('manda solo lo que lleva gasto y suma sin perder centavos', () => {
    expect(datosDeSaldo(edicion()).renglones).toEqual([{ rubroId: 'Abonos', monto: '1500.00' }]);
    expect(totalEscrito([renglon('a', '0.10'), renglon('b', '0.20')])).toBe('0.30');
    expect(totalEscrito([renglon('a', '1,5')])).toBeNull();
  });
});

describe('lo que falta para guardar', () => {
  it.each([
    [{ fechaDeCorte: '' }, /hasta qué día/],
    [{ fechaDeCorte: '2027-01-01' }, /anterior al 01\/01\/2027/],
    [{ renglones: [renglon('a', '')] }, /al menos un rubro/],
    [{ renglones: [renglon('a', 'x')] }, /Revise los montos/],
    [{ renglones: [renglon('Viejo', '1', true)] }, /está inactivo/],
    [{ modo: 'corregir' as const }, /por qué/],
  ])('%o', (cambios, mensaje) => {
    expect(faltaParaGuardar(edicion(cambios), '2027-01-01')).toMatch(mensaje);
  });

  it('nada si está completo', () => {
    expect(faltaParaGuardar(edicion(), '2027-01-01')).toBeNull();
    expect(faltaParaGuardar(edicion({ modo: 'corregir', motivo: 'Un cero' }), '2027-01-01')).toBeNull();
  });
});

describe('lo que se dice antes de guardar', () => {
  it('el total, la siembra, la fecha y cada rubro con gasto', () => {
    const monto = formatearMonto('1500.00');

    expect(resumenDeGuardado(edicion(), 'Maíz')).toBe(
      `Se anota como ya gastado ${monto} en «Maíz», hasta el 31/12/2026: Abonos ${monto}.`,
    );
  });
});

describe('cuándo se ofrece la pestaña', () => {
  const impedimento = (codigo: string) => ({ codigo, mensaje: '' });

  it('con la carga abierta o con algo ya anotado', () => {
    const saldo = { fechaDeCorte: '2026-12-31', total: '1.00', renglones: [] };
    const cerrada = impedimento('correccion_con_carga_cerrada');

    expect(seOfreceElSaldo(lectura())).toBe(true);
    expect(seOfreceElSaldo(lectura({ impedimento: impedimento('saldo_inicial_con_costo_salido') }))).toBe(true);
    expect(seOfreceElSaldo(lectura({ saldo, impedimento: cerrada }))).toBe(true);
  });

  it('no con la carga cerrada o el ciclo cerrado sin nada anotado, ni sin lectura', () => {
    expect(seOfreceElSaldo(lectura({ impedimento: impedimento('saldo_inicial_con_carga_cerrada') }))).toBe(false);
    expect(seOfreceElSaldo(lectura({ impedimento: impedimento('ciclo_no_abierto') }))).toBe(false);
    expect(seOfreceElSaldo(null)).toBe(false);
  });

  it('suma lo cargado aparte solo del ciclo y del rubro', () => {
    const compra = { asignacionId: '1', anio: 2026, numero: 1, fechaDelOrigen: '2026-12-20', fecha: '2027-01-01' };
    const comprasAnteriores = [
      { ...compra, destino: 'ciclo' as const, rubroId: 'a', rubroNombre: 'A', monto: '800.00' },
      { ...compra, destino: 'ciclo' as const, rubroId: 'a', rubroNombre: 'A', monto: '0.50' },
      { ...compra, destino: 'bolsa' as const, rubroId: 'a', rubroNombre: 'A', monto: '99.00' },
    ];

    expect(cargadoAparte(lectura({ comprasAnteriores }), 'a')).toBe('800.50');
    expect(cargadoAparte(lectura({ comprasAnteriores }), 'b')).toBeNull();
  });
});
