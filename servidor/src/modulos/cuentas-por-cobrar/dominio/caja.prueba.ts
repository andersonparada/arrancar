import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Caja, type DatosDeCaja } from './caja.js';
import { CajaDirectaIntocable, CajaInvalida } from './errores-de-cajas.js';

const empresaId = Identificador.nuevo<'Empresa'>();
const datos = (cambios: Partial<DatosDeCaja> = {}): DatosDeCaja => ({
  nombre: '  Caja 1  ',
  localidadId: null,
  bodegaId: null,
  activa: true,
  ...cambios,
});

const comoDirecta = (caja: Caja) => Caja.reconstruir({ ...caja.instantanea(), clase: 'directa' });

describe('Caja', () => {
  it('nace con turno, con el nombre recortado', () => {
    const caja = Caja.crear(empresaId, datos());

    expect(caja.instantanea()).toMatchObject({ nombre: 'Caja 1', clase: 'con_turno', activa: true });
    expect(caja.esDirecta).toBe(false);
  });

  it('exige un nombre de 1 a 80 caracteres', () => {
    expect(() => Caja.crear(empresaId, datos({ nombre: '   ' }))).toThrow(CajaInvalida);
    expect(() => Caja.crear(empresaId, datos({ nombre: 'x'.repeat(81) }))).toThrow(CajaInvalida);
    expect(() => Caja.crear(empresaId, datos({ nombre: 'x'.repeat(80) }))).not.toThrow();
  });

  it('cambia sus datos y valida el nombre nuevo', () => {
    const caja = Caja.crear(empresaId, datos());

    caja.cambiarDatos(datos({ nombre: 'Caja 2', activa: false }));

    expect(caja.instantanea()).toMatchObject({ nombre: 'Caja 2', activa: false });
    expect(() => caja.cambiarDatos(datos({ nombre: '' }))).toThrow(CajaInvalida);
  });

  it('la caja directa no se edita', () => {
    const directa = comoDirecta(Caja.crear(empresaId, datos()));

    expect(directa.esDirecta).toBe(true);
    expect(() => directa.cambiarDatos(datos({ activa: false }))).toThrow(CajaDirectaIntocable);
    expect(() => directa.exigirQueSeaEditable()).toThrow(CajaDirectaIntocable);
  });
});
