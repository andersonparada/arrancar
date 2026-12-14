import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { MediosDePago } from '../../servicios/tipos-de-pagos';
import { cargoDeEjemplo } from './ejemplos-de-pago';
import {
  conProveedorElegido,
  formasDisponibles,
  juntarCuentasDeNotas,
  opcionesDeCuentasParaNotas,
  opcionesDeProveedores,
} from './opciones-del-pago';

const cuenta = (id: string, nombre: string) => ({ cuentaBancariaId: id, cuentaBancariaNombre: nombre });

describe('cuentas para filtrar las notas', () => {
  it('acumula las cuentas vistas sin repetir, así el selector no se encoge al filtrar', () => {
    const sinFiltro = juntarCuentasDeNotas(
      [],
      [cuenta('b', 'Banco B'), cuenta('a', 'Banco A'), cuenta('a', 'Banco A')],
    );
    const filtrada = juntarCuentasDeNotas(sinFiltro, [cuenta('a', 'Banco A')]);

    expect(filtrada).toBe(sinFiltro);
    expect(opcionesDeCuentasParaNotas(null, filtrada).map(({ texto }) => texto)).toEqual(['Banco A', 'Banco B']);
  });

  it('agrega una cuenta nueva que aparece después', () => {
    const vistas = juntarCuentasDeNotas([cuenta('a', 'Banco A')], [cuenta('c', 'Banco C')]);
    expect(vistas.map(({ cuentaBancariaId }) => cuentaBancariaId)).toEqual(['a', 'c']);
  });

  it('con acceso a Bancos usa sus cuentas', () => {
    const medios = { cuentas: [{ cuentaBancariaId: 'z', nombre: 'Cuenta Z' }] } as unknown as MediosDePago;
    expect(opcionesDeCuentasParaNotas(medios, [cuenta('a', 'Banco A')])).toEqual([{ valor: 'z', texto: 'Cuenta Z' }]);
  });
});

describe('proveedores del pago', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const base = { proveedorId: 'p', nombre: 'Agro', nit: null, contrasenas: 1, monedas: ['GTQ'] };

  it('dice lo disponible solo si parte está comprometida', () => {
    const [con] = opcionesDeProveedores([{ ...base, porPagar: '1000.00', disponible: '700.00' }]);
    const [sin] = opcionesDeProveedores([{ ...base, porPagar: '1000.00', disponible: '1000.00' }]);
    expect(con?.texto).toMatch(/por pagar .*1,000\.00 \(disponible .*700\.00\)/);
    expect(sin?.texto).not.toMatch(/disponible/);
  });
});

describe('proveedor elegido en el selector', () => {
  const proveedor = (id: string) => ({
    proveedorId: id,
    nombre: id,
    nit: null,
    porPagar: '1.00',
    disponible: '1.00',
    contrasenas: 0,
    monedas: ['GTQ'],
  });

  it('no lo repite si la lista ya trae al mismo proveedor como otro objeto', () => {
    const lista = [proveedor('x'), proveedor('y')];
    expect(conProveedorElegido(lista, proveedor('x'))).toBe(lista);
  });

  it('lo agrega si la lista no lo trae', () => {
    expect(conProveedorElegido([proveedor('y')], proveedor('x')).map((p) => p.proveedorId)).toEqual(['y', 'x']);
  });

  it('no agrega nada si no hay elegido', () => {
    const lista = [proveedor('y')];
    expect(conProveedorElegido(lista, undefined)).toBe(lista);
  });
});

describe('formas de pago disponibles', () => {
  const inicial = cargoDeEjemplo('i', { origen: 'saldo_inicial' });
  const delLibro = cargoDeEjemplo('a');
  const todos = () => true;

  it('el cheque de apertura va antes de la cuenta de apertura y pide su permiso', () => {
    expect(formasDisponibles(todos, [inicial])).toEqual([
      'cheque',
      'nota_de_debito',
      'tarjeta',
      'nota_ligada',
      'cheque_de_apertura',
      'cuenta_de_apertura',
    ]);
    const soloLiga = (permiso: string) => permiso === 'cuentas-por-pagar.pagos.ligar-cheques-de-apertura';
    expect(formasDisponibles(soloLiga, [inicial])).toEqual(['cheque_de_apertura']);
  });

  it('las dos formas de apertura solo se ofrecen si el proveedor tiene saldos iniciales', () => {
    expect(formasDisponibles(todos, [delLibro])).toEqual(['cheque', 'nota_de_debito', 'tarjeta', 'nota_ligada']);
    expect(formasDisponibles(todos, null)).toContain('cheque_de_apertura');
  });
});

describe('formas de pago con cargos en moneda extranjera', () => {
  const puede = () => true;
  const inicialEnDolares = cargoDeEjemplo('i', { origen: 'saldo_inicial', moneda: 'USD', tipoDeCambio: '7.80' });
  const inicialEnQuetzales = cargoDeEjemplo('q', { origen: 'saldo_inicial' });

  it('no ofrece el cheque de apertura si los saldos iniciales son en dólares, pero sí la cuenta de apertura', () => {
    const formas = formasDisponibles(puede, [inicialEnDolares]);
    expect(formas).not.toContain('cheque_de_apertura');
    expect(formas).toContain('cuenta_de_apertura');
  });

  it('ofrece el cheque de apertura si hay un saldo inicial en quetzales', () => {
    expect(formasDisponibles(puede, [inicialEnDolares, inicialEnQuetzales])).toContain('cheque_de_apertura');
  });
});
