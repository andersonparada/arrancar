import { describe, expect, it } from 'vitest';
import type { Trabajador } from '../../servicios/trabajadores.api';
import { contarIncompletos, filtrarTrabajadores, SIN_FILTROS } from './filtros-de-trabajadores';

const persona = (nombre: string, extra: Partial<Trabajador> = {}): Trabajador =>
  ({ id: nombre, nombre, codigo: 'T-1', activo: true, datosIncompletos: false, ...extra }) as Trabajador;

const lista = [
  persona('Óscar Pérez'),
  persona('Ana López', { codigo: 'T-2' }),
  persona('Bruno Díaz', { activo: false, datosIncompletos: true }),
];

describe('filtros de trabajadores', () => {
  it('por omisión muestra solo a los activos, por nombre', () => {
    expect(filtrarTrabajadores(lista, SIN_FILTROS).map((t) => t.nombre)).toEqual(['Ana López', 'Óscar Pérez']);
  });

  it('busca sin importar tildes ni mayúsculas, en nombre y código', () => {
    expect(filtrarTrabajadores(lista, { ...SIN_FILTROS, texto: 'oscar' })).toHaveLength(1);
    expect(filtrarTrabajadores(lista, { ...SIN_FILTROS, texto: 't-2' })).toHaveLength(1);
  });

  it('puede mostrar a los inactivos o a todos', () => {
    expect(filtrarTrabajadores(lista, { ...SIN_FILTROS, estado: 'inactivos' })).toHaveLength(1);
    expect(filtrarTrabajadores(lista, { ...SIN_FILTROS, estado: 'todos' })).toHaveLength(3);
  });

  it('cuenta los incompletos solo entre los activos', () => {
    expect(contarIncompletos(lista)).toBe(0);
    expect(contarIncompletos([persona('Rosa', { datosIncompletos: true })])).toBe(1);
  });
});
