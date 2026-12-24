import { describe, expect, it } from 'vitest';
import type { Caja } from '../../servicios/cajas.api';
import type { Turno } from '../../servicios/turnos.api';
import {
  accesoParaAbrir,
  cajasParaAbrir,
  masRecientesPrimero,
  opcionesDeCajas,
  resumenDeApertura,
  revisarFondo,
} from './edicion-de-turno';

const caja = (id: string, nombre: string, extra: Partial<Caja> = {}): Caja => ({
  id,
  nombre,
  clase: 'con_turno',
  localidadId: null,
  localidadNombre: null,
  bodegaId: null,
  bodegaNombre: null,
  activa: true,
  ...extra,
});

const turno = (id: string, cajaId: string, abiertoEn: string): Turno => ({
  id,
  cajaId,
  cajaNombre: 'x',
  numero: 1,
  anioDeNumero: 2026,
  responsableId: 'u',
  responsable: 'ana',
  abiertoEn,
  cerradoEn: null,
  fechaDeOperacion: '2026-11-30',
  fondoInicial: '0.00',
  estado: 'abierto',
});

describe('revisar el fondo inicial', () => {
  it('acepta enteros y decimales, y los deja con dos decimales', () => {
    expect(revisarFondo('500')).toEqual({ fondo: '500.00' });
    expect(revisarFondo(' 500.5 ')).toEqual({ fondo: '500.50' });
    expect(revisarFondo(0)).toEqual({ fondo: '0.00' });
  });

  it('dice cómo corregir cuando falta o está mal escrito', () => {
    expect(revisarFondo('')).toHaveProperty('error');
    expect(revisarFondo(null)).toHaveProperty('error');
    expect(revisarFondo('-5').error).toContain('solo con números');
    expect(revisarFondo('1.234').error).toContain('dos decimales');
    expect(revisarFondo('10Q').error).toBeDefined();
    expect(revisarFondo('1,5').error).toBeDefined();
    expect(revisarFondo('Q1,000.00')).toEqual({ fondo: '1000.00' });
  });
});

describe('cajas para abrir turno', () => {
  it('deja las activas con turno y sin turno abierto, por nombre', () => {
    const cajas = [
      caja('c', 'Zeta'),
      caja('a', 'Alfa'),
      caja('d', 'Directa', { clase: 'directa' }),
      caja('i', 'Inactiva', { activa: false }),
      caja('o', 'Ocupada'),
    ];
    const resultado = cajasParaAbrir(cajas, [turno('t', 'o', '2026-11-30T08:00:00Z')]);
    expect(resultado.map((c) => c.nombre)).toEqual(['Alfa', 'Zeta']);
  });
});

describe('opciones y resumen', () => {
  it('ofrece las cajas por nombre con la opción vacía primero', () => {
    const opciones = opcionesDeCajas([caja('b', 'Beta'), caja('a', 'Alfa', { activa: false })], 'Todas las cajas');
    expect(opciones.map((o) => o.texto)).toEqual(['Todas las cajas', 'Alfa (inactiva)', 'Beta']);
  });

  it('resume lo que pasará al abrir', () => {
    expect(resumenDeApertura('Caja 1', 'Q 500.00')).toContain('«Caja 1» con un fondo inicial de Q 500.00');
  });

  it('ordena los turnos del más reciente al más antiguo', () => {
    const turnos = [turno('1', 'a', '2026-11-29T08:00:00Z'), turno('2', 'a', '2026-11-30T08:00:00Z')];
    expect(masRecientesPrimero(turnos).map((t) => t.id)).toEqual(['2', '1']);
  });
});

describe('accesoParaAbrir', () => {
  const con =
    (...permisos: string[]) =>
    (p: string) =>
      permisos.includes(p);
  it('abrir sin poder ver las cajas no ofrece el botón y avisa qué falta', () => {
    expect(accesoParaAbrir(con('cuentas-por-cobrar.turnos.abrir'))).toBe('sin-ver-cajas');
  });
  it('con abrir y ver cajas es completo; sin abrir no hay nada que decir', () => {
    expect(accesoParaAbrir(con('cuentas-por-cobrar.turnos.abrir', 'cuentas-por-cobrar.cajas.ver'))).toBe('completo');
    expect(accesoParaAbrir(con('cuentas-por-cobrar.cajas.ver'))).toBe('ninguno');
  });
});
