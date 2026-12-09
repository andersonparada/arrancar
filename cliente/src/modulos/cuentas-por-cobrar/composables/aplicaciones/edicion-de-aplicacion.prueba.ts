import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SaldoDeDocumento } from '../../servicios/tipos-de-aplicaciones';
import {
  erroresDeAplicacion,
  erroresPorFactura,
  notaConSaldoLibre,
  notaTrasRecargar,
  resumenDeAplicacion,
  resumenDeConfirmacion,
  rutaParaAplicar,
  separarPorCompatibilidad,
  solicitudDeAplicacion,
} from './edicion-de-aplicacion';
import { resumenDeQuitar } from './usar-quitar-aplicacion';

beforeEach(() => setActivePinia(createPinia()));

const documento = (cambios: Partial<SaldoDeDocumento>): SaldoDeDocumento => ({
  id: 'x',
  tipo: 'factura',
  serie: 'A',
  numero: '1',
  fechaEmision: '2026-03-10',
  vencimiento: null,
  total: '100.00',
  saldo: '100.00',
  deControl: false,
  vencido: false,
  ...cambios,
});

const nota = documento({ id: 'n', tipo: 'nota_de_credito', serie: 'N', saldo: '150.00' });
const vieja = documento({ id: 'a', fechaEmision: '2026-01-05', saldo: '100.00' });
const nueva = documento({ id: 'b', fechaEmision: '2026-02-05', saldo: '80.50' });
const cargos = [nueva, vieja];

describe('resumenDeAplicacion', () => {
  it('suma lo escrito, ignora lo vacío o en cero y dice cuánto queda libre', () => {
    const resumen = resumenDeAplicacion(nota, { a: '100.00', b: '', c: '0' });
    expect(resumen).toMatchObject({ aplicadoCentavos: 10000, restanteCentavos: 5000, facturas: 1, sobrepasa: false });
  });

  it('avisa si se rebaja más de lo libre', () => {
    expect(resumenDeAplicacion(nota, { a: '100', b: '80.50' }).sobrepasa).toBe(true);
  });

  it('sin nota elegida no hay nada libre', () => {
    expect(resumenDeAplicacion(null, { a: '10' })).toMatchObject({ libreCentavos: 0, sobrepasa: true });
  });
});

describe('separarPorCompatibilidad', () => {
  it('ordena por emisión y aparta las facturas del otro tipo (control o fiscal)', () => {
    const deControl = documento({ id: 'c', deControl: true });
    const { compatibles, incompatibles } = separarPorCompatibilidad(nota, [nueva, deControl, vieja]);
    expect(compatibles.map(({ id }) => id)).toEqual(['a', 'b']);
    expect(incompatibles.map(({ id }) => id)).toEqual(['c']);
  });

  it('sin nota no hay con qué cruzar', () => {
    expect(separarPorCompatibilidad(null, cargos).compatibles).toEqual([]);
  });
});

describe('erroresDeAplicacion', () => {
  it('pide elegir la nota', () => {
    expect(erroresDeAplicacion(null, cargos, {})).toHaveProperty('nota');
  });

  it('pide escribir algún monto', () => {
    expect(erroresDeAplicacion(nota, cargos, {})).toHaveProperty('aplicaciones');
  });

  it('marca la factura cuyo monto no es válido o pasa de lo que debe', () => {
    const errores = erroresDeAplicacion(nota, cargos, { a: '100.01', b: 'abc' });
    expect(errores['cargo-a']).toContain('Q');
    expect(errores['cargo-b']).toContain('mayor que cero');
  });

  it('rechaza pasarse del saldo libre de la nota y dice cuánto tiene', () => {
    const errores = erroresDeAplicacion(nota, cargos, { a: '100', b: '80.50' });
    expect(errores.aplicaciones).toContain('150.00');
  });

  it('sin problemas devuelve vacío', () => {
    expect(erroresDeAplicacion(nota, cargos, { a: '100', b: '50.00' })).toEqual({});
  });
});

describe('solicitudDeAplicacion', () => {
  it('manda solo las facturas con monto, con dos decimales', () => {
    const solicitud = solicitudDeAplicacion([vieja, nueva], { a: '100', b: '' });
    expect(solicitud).toEqual({ aplicaciones: [{ cargoId: 'a', monto: '100.00' }] });
  });
});

describe('erroresPorFactura', () => {
  it('lleva el error del servidor a la fila de su factura', () => {
    const solicitud = {
      aplicaciones: [
        { cargoId: 'a', monto: '1.00' },
        { cargoId: 'b', monto: '2.00' },
      ],
    };
    const errores = erroresPorFactura(
      { 'aplicaciones.1.monto': 'Pasa del saldo.', 'aplicaciones.0.cargoId': 'No es de control.', otro: 'Algo.' },
      solicitud,
    );
    expect(errores).toEqual({ 'cargo-b': 'Pasa del saldo.', 'cargo-a': 'No es de control.', otro: 'Algo.' });
  });
});

describe('resumenDeQuitar', () => {
  it('dice qué factura vuelve a deber y qué recupera la nota', () => {
    const texto = resumenDeQuitar({
      id: 'x',
      abonoId: 'n',
      cargoId: 'a',
      clienteId: 'c',
      monto: '50.00',
      fecha: '2026-03-20',
      vigente: true,
      abono: 'N-1',
      cargo: 'A-1',
      automatica: false,
    });
    expect(texto).toContain('N-1');
    expect(texto).toContain('A-1');
    expect(texto).toContain('vuelve a deber');
  });
});

describe('accesos a la pantalla', () => {
  it('solo una nota vigente con saldo libre tiene algo que aplicar', () => {
    expect(notaConSaldoLibre({ clase: 'abono', estado: 'vigente', saldo: '5.00' })).toBe(true);
    expect(notaConSaldoLibre({ clase: 'abono', estado: 'vigente', saldo: '0.00' })).toBe(false);
    expect(notaConSaldoLibre({ clase: 'abono', estado: 'anulado', saldo: '5.00' })).toBe(false);
    expect(notaConSaldoLibre({ clase: 'cargo', estado: 'vigente', saldo: '5.00' })).toBe(false);
  });

  it('lleva el cliente y la nota en la dirección', () => {
    expect(rutaParaAplicar('c1', 'n1').query).toEqual({ clienteId: 'c1', notaId: 'n1' });
    expect(rutaParaAplicar('c1').query).toEqual({ clienteId: 'c1' });
  });
});

describe('resumenDeConfirmacion', () => {
  it('dice cuánto rebaja, a cuántas facturas y qué le sobra a la nota', () => {
    const texto = resumenDeConfirmacion(nota, resumenDeAplicacion(nota, { a: '100' }), 'Ana');
    expect(texto).toContain('Q');
    expect(texto).toContain('1 factura');
    expect(texto).toContain('libres');
  });

  it('avisa cuando la nota se agota', () => {
    const texto = resumenDeConfirmacion(nota, resumenDeAplicacion(nota, { a: '100', b: '50' }), 'Ana');
    expect(texto).toContain('2 facturas');
    expect(texto).toContain('sin saldo');
  });
});

describe('notaTrasRecargar', () => {
  it('conserva la nota elegida aunque se haya agotado', () => {
    expect(notaTrasRecargar('n', [])).toBe('n');
    expect(notaTrasRecargar('n', [documento({ id: 'otra' })])).toBe('n');
  });

  it('solo elige sola cuando no había nota y queda una', () => {
    expect(notaTrasRecargar(null, [documento({ id: 'otra' })])).toBe('otra');
    expect(notaTrasRecargar(null, [documento({ id: 'a' }), documento({ id: 'b' })])).toBeNull();
    expect(notaTrasRecargar(null, [])).toBeNull();
  });
});
