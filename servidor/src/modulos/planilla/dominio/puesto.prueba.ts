import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDePuesto } from './datos-de-puesto.js';
import { PuestoInvalido } from './errores-de-puesto.js';
import { Puesto } from './puesto.js';

const empresaId = Identificador.nuevo<'Empresa'>();

/** «Secretaria» de `docs/modulos/diseno-planilla.md` §21.2: sueldo ordinario de Q4,000 mensual. */
const secretaria = (cambios: Partial<DatosDePuesto> = {}): DatosDePuesto => ({
  nombre: 'Secretaria',
  descripcion: null,
  departamentoId: null,
  actividad: 'no_agricola',
  tipoDePago: 'sueldo',
  periodicidad: 'mensual',
  salarioBase: '4000',
  unidadDelSalario: 'mes',
  jornada: 'diurna',
  horasSemanales: null,
  destinoDelCosto: 'administracion',
  claseDeTrabajo: 'intelectual',
  naturalezaDeLaLabor: 'permanente',
  conceptos: [],
  activo: true,
  ...cambios,
});

/** «Cortador de café» de §21.2: jornal de Q110, semanal, por temporada. */
const cortador = (cambios: Partial<DatosDePuesto> = {}): DatosDePuesto =>
  secretaria({
    nombre: 'Cortador de café',
    actividad: 'agricola',
    tipoDePago: 'mixto',
    periodicidad: 'semanal',
    salarioBase: '110.00',
    unidadDelSalario: 'dia',
    claseDeTrabajo: 'manual',
    naturalezaDeLaLabor: 'temporal',
    destinoDelCosto: 'produccion',
    ...cambios,
  });

const crear = (datos: DatosDePuesto) => Puesto.crear(empresaId, datos).instantanea();

describe('Puesto', () => {
  it('crea la secretaria con el salario a dos decimales', () => {
    const puesto = crear(secretaria());

    expect(puesto).toMatchObject({
      nombre: 'Secretaria',
      salarioBase: '4000.00',
      unidadDelSalario: 'mes',
      activo: true,
    });
  });

  it('crea el cortador de café con jornal por día', () => {
    expect(crear(cortador())).toMatchObject({ tipoDePago: 'mixto', salarioBase: '110.00', unidadDelSalario: 'dia' });
  });

  it('un puesto confidencial queda sin salario ni unidad', () => {
    const puesto = crear(secretaria({ salarioBase: null, unidadDelSalario: null }));

    expect(puesto.salarioBase).toBeNull();
  });

  it('recorta el nombre y la descripción vacía queda en nulo', () => {
    const puesto = crear(secretaria({ nombre: '  Secretaria  ', descripcion: '   ' }));

    expect(puesto).toMatchObject({ nombre: 'Secretaria', descripcion: null });
  });

  it.each([
    ['un nombre vacío', secretaria({ nombre: '  ' })],
    ['un nombre de más de 80 caracteres', secretaria({ nombre: 'x'.repeat(81) })],
    ['una descripción de más de 300 caracteres', secretaria({ descripcion: 'x'.repeat(301) })],
    ['un salario sin unidad', secretaria({ unidadDelSalario: null })],
    ['una unidad sin salario', secretaria({ salarioBase: null })],
    ['un salario en cero', secretaria({ salarioBase: '0.00' })],
    ['un salario con tres decimales', secretaria({ salarioBase: '4000.123' })],
    ['un destajo con salario', cortador({ tipoDePago: 'destajo' })],
    ['un sueldo por día', secretaria({ unidadDelSalario: 'dia' })],
    ['un jornal por mes', cortador({ tipoDePago: 'jornal', unidadDelSalario: 'mes' })],
    ['horas semanales sin jornada parcial', secretaria({ horasSemanales: '20' })],
    ['jornada parcial sin horas', secretaria({ jornada: 'parcial' })],
    ['jornada parcial de 48 horas', secretaria({ jornada: 'parcial', horasSemanales: '48' })],
    ['una actividad inválida', secretaria({ actividad: 'otra' as never })],
    ['una clase de trabajo inválida', secretaria({ claseDeTrabajo: 'otra' as never })],
  ])('rechaza %s', (_caso, datos) => {
    expect(() => crear(datos)).toThrow(PuestoInvalido);
  });

  it('acepta la jornada parcial con sus horas, con un decimal', () => {
    expect(crear(secretaria({ jornada: 'parcial', horasSemanales: '22.5' })).horasSemanales).toBe('22.5');
  });

  it('el destajo se crea sin salario', () => {
    const puesto = crear(cortador({ tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null }));

    expect(puesto.tipoDePago).toBe('destajo');
  });

  it('cambiar los datos no cambia si está activo', () => {
    const puesto = Puesto.crear(empresaId, secretaria());
    puesto.inactivar();

    puesto.cambiarDatos({ ...secretaria({ nombre: 'Recepcionista' }) });

    expect(puesto.instantanea()).toMatchObject({ nombre: 'Recepcionista', activo: false });
  });

  it('se inactiva y se reactiva', () => {
    const puesto = Puesto.crear(empresaId, secretaria());

    puesto.inactivar();
    expect(puesto.instantanea().activo).toBe(false);
    puesto.reactivar();
    expect(puesto.instantanea().activo).toBe(true);
  });
});
