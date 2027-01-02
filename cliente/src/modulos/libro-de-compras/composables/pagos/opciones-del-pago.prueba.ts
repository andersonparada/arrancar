import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { MovimientoDisponible } from '../../servicios/pagos.api';
import {
  avisoDelElegido,
  avisoDeMovimientos,
  dondeAnotar,
  opcionesDeForma,
  opcionesDeMovimiento,
  recordarElegido,
  textoDelMovimiento,
  type ContextoDeLasFormas,
} from './opciones-del-pago';

const contexto: ContextoDeLasFormas = { tipoDePersona: 'individual', conContabilidad: true, alCerrarElAnio: 'impide' };
const valores = (cambios: Partial<ContextoDeLasFormas> = {}) =>
  opcionesDeForma({ ...contexto, ...cambios }).map(({ valor }) => valor);

describe('¿Con qué se pagó?', () => {
  it('al pagar ofrece «No sé todavía»; al devolver no; al aclarar ofrece al contador', () => {
    expect(valores()).toEqual(['efectivo', 'banco', 'propietario', 'por_aclarar']);
    expect(valores({ devolucion: true })).toEqual(['efectivo', 'banco', 'propietario']);
    expect(valores({ aclarar: true })).toEqual(['efectivo', 'banco', 'propietario', 'contador']);
  });

  it('a una sociedad le dice «socio» y sin tipo de persona deshabilita esa forma', () => {
    const deSociedad = opcionesDeForma({ ...contexto, tipoDePersona: 'juridica' })[2];
    expect(deSociedad?.texto).toContain('socio');
    expect(opcionesDeForma({ ...contexto, tipoDePersona: null })[2]?.deshabilitada).toBe(true);
  });
});

describe('lo que no se pudo traer', () => {
  it('no afirma que falte el tipo de persona ni deshabilita al dueño', () => {
    const dueno = opcionesDeForma({ ...contexto, tipoDePersona: undefined })[2];

    expect(dueno?.deshabilitada).toBeFalsy();
    expect(dueno?.ayuda).toBeUndefined();
  });
});

const movimiento = (id: string): MovimientoDisponible => ({
  ...{ id, fecha: '2026-12-15', tipo: 'cheque', numero: '10', cuenta: 'Principal' },
  ...{ beneficiario: null, concepto: 'General', monto: '100.00', disponible: '100.00' },
});

describe('la lista de movimientos', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('conserva el elegido aunque la búsqueda ya no lo traiga, sin repetirlo', () => {
    const valoresDe = (lista: MovimientoDisponible[]) =>
      opcionesDeMovimiento(lista, movimiento('a')).map(({ valor }) => valor);

    expect(valoresDe([movimiento('b')])).toEqual([null, 'a', 'b']);
    expect(valoresDe([movimiento('a')])).toEqual([null, 'a']);
  });

  it('avisa cuando está cortada o la búsqueda no encuentra nada', () => {
    expect(avisoDeMovimientos({ buscado: '', cantidad: 100, hayMas: true })).toContain('solo los 100 más recientes');
    expect(avisoDeMovimientos({ buscado: 'x', cantidad: 100, hayMas: true })).toContain('Escriba más');
    expect(avisoDeMovimientos({ buscado: 'x', cantidad: 0, hayMas: false })).toContain('coincide');
    expect(avisoDeMovimientos({ buscado: '', cantidad: 3, hayMas: false })).toBeNull();
  });
});

describe('dónde anotar el movimiento que falta', () => {
  const rutas = (devolucion: boolean, permisos: string[]) =>
    dondeAnotar(devolucion, (permiso) => permisos.includes(permiso)).map(({ to }) => to);
  const todos = ['bancos.notas.ver', 'bancos.notas.crear', 'bancos.cheques.ver', 'bancos.cheques.emitir'];

  it('al pagar, la transferencia o el cheque; al devolver, solo el crédito', () => {
    expect(rutas(false, todos)).toEqual(['/bancos/notas', '/bancos/cheques']);
    expect(rutas(true, todos)).toEqual(['/bancos/notas']);
  });

  it('solo a quien puede entrar y además anotar', () => {
    expect(rutas(false, ['bancos.notas.crear', 'bancos.cheques.ver'])).toEqual([]);
    expect(rutas(false, ['bancos.notas.ver', 'bancos.cheques.ver', 'bancos.cheques.emitir'])).toEqual([
      '/bancos/cheques',
    ]);
  });
});

describe('cómo se lee un movimiento', () => {
  const movimiento = {
    ...{ id: 'm', fecha: '2027-01-05', tipo: 'cheque' as const, numero: 'Cheque 101', cuenta: 'Monetaria' },
    ...{ beneficiario: 'Quebrada B', concepto: 'Pago', monto: '1120.00', disponible: '1120.00' },
  };

  it('no repite «Cheque» si la referencia ya lo dice, y sin él lo antepone', () => {
    expect(textoDelMovimiento(movimiento)).toContain(' · Cheque 101 · ');
    expect(textoDelMovimiento(movimiento)).not.toContain('Cheque Cheque');
    expect(textoDelMovimiento({ ...movimiento, numero: '102' })).toContain(' · Cheque 102 · ');
  });

  it('de un cheque dice siempre a nombre de quién salió', () => {
    expect(textoDelMovimiento(movimiento)).toContain('Quebrada B');
    expect(textoDelMovimiento({ ...movimiento, beneficiario: null })).toContain('sin beneficiario anotado');
  });
});

describe('el aviso del cheque elegido', () => {
  const movimiento = {
    ...{ id: 'm1', fecha: '2027-01-01', tipo: 'cheque' as const, numero: '101', cuenta: 'Banco' },
    ...{ beneficiario: 'Juan Pérez', concepto: 'Compras', monto: '10.00', disponible: '10.00' },
    aviso: 'El cheque está a nombre de Juan Pérez, no de Agro Uno.',
  };
  const recordado = { movimiento, proveedorId: 'uno' };

  it('con el mismo proveedor es el del servidor', () => {
    expect(avisoDelElegido(recordado, 'uno')).toBe(movimiento.aviso);
    expect(avisoDelElegido(null, 'uno')).toBeUndefined();
  });

  it('al cambiar de proveedor no queda nombrando al anterior', () => {
    const aviso = avisoDelElegido(recordado, 'dos');

    expect(aviso).toContain('está a nombre de Juan Pérez');
    expect(aviso).not.toContain('Agro Uno');
    expect(avisoDelElegido({ ...recordado, movimiento: { ...movimiento, tipo: 'debito' } }, 'dos')).toBeUndefined();
  });
});

describe('el movimiento que se recuerda', () => {
  const yaTiene = movimiento('a');
  const sinLlegar = { movimientos: [], yaTiene };

  it('al corregir no dice que cambió el proveedor cuando llega la lista sin el cheque del pago', () => {
    const antes = recordarElegido('a', sinLlegar, null);
    const despues = recordarElegido('a', { ...sinLlegar, proveedorDeLaLista: 'uno' }, antes);

    expect(despues).toEqual({ movimiento: yaTiene, proveedorId: 'uno' });
    expect(avisoDelElegido(despues, 'uno')).toBeUndefined();
  });

  it('si después cambia el proveedor, conserva el anterior y pide revisar el cheque', () => {
    const antes = recordarElegido('a', { ...sinLlegar, proveedorDeLaLista: 'uno' }, null);
    const despues = recordarElegido('a', { ...sinLlegar, proveedorDeLaLista: 'dos' }, antes);

    expect(despues).toBe(antes);
    expect(avisoDelElegido(despues, 'dos')).toContain('Cambió el proveedor');
  });

  it('el escogido sin proveedor no se pierde cuando la lista ya no lo trae', () => {
    const antes = recordarElegido('b', { movimientos: [movimiento('b')] }, null);

    expect(recordarElegido('b', { movimientos: [], proveedorDeLaLista: 'uno' }, antes)).toBe(antes);
    expect(recordarElegido('c', { movimientos: [] }, antes)).toBeNull();
  });
});

describe('al corregir un pago con cheque', () => {
  it('el que el pago tenía sigue en la lista después de elegir otro', () => {
    const lista = [movimiento('b'), movimiento('c')];

    const valores = opcionesDeMovimiento(lista, movimiento('b'), movimiento('a')).map(({ valor }) => valor);

    expect(valores).toEqual([null, 'a', 'b', 'c']);
    expect(opcionesDeMovimiento(lista, movimiento('a'), movimiento('a'))).toHaveLength(4);
  });

  it('el aviso no pone dos puntos si el beneficiario termina en «S.A.»', () => {
    const cheque = { ...movimiento('a'), tipo: 'cheque' as const, beneficiario: 'El Surco, S.A.' };

    expect(avisoDelElegido({ movimiento: cheque, proveedorId: 'uno' }, 'dos')).toContain('El Surco, S.A. Revise');
  });
});
