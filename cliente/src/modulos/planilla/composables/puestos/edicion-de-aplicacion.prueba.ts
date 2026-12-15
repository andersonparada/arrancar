import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { OcupanteDelPuesto } from '../../servicios/puestos.api';
import {
  aplicacionAbierta,
  aplicacionCerrada,
  alternarCondicion,
  datosDeAplicacion,
  elegirTodas,
  cambiaElSalario,
  queSePierde,
  resumenDeAplicacion,
} from './edicion-de-aplicacion';

const ocupante = (id: string, ajustada: boolean) => ({ condicion: { id, ajustada } }) as unknown as OcupanteDelPuesto;
const vigentes = [ocupante('c1', false), ocupante('c2', true)];

const conSalario = { salarioBase: '3000.00', unidadDelSalario: 'mes' } as never;
const sinSalario = { salarioBase: null, unidadDelSalario: null } as never;
const conSalarioHoy = {
  condicion: { id: 'c3', salarioBase: '3000.00', unidadDelSalario: 'mes' },
} as unknown as OcupanteDelPuesto;

describe('aplicar el puesto a condiciones vigentes', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('abre con las no ajustadas marcadas', () => {
    expect(aplicacionAbierta(vigentes)).toMatchObject({ abierta: true, elegidas: ['c1'] });
  });

  it('marca y desmarca una condición, o todas', () => {
    const edicion = { ...aplicacionCerrada(), elegidas: ['c1'] };
    expect(alternarCondicion(edicion, 'c2')).toEqual(['c1', 'c2']);
    expect(alternarCondicion(edicion, 'c1')).toEqual([]);
    expect(elegirTodas(vigentes, true)).toEqual(['c1', 'c2']);
    expect(elegirTodas(vigentes, false)).toEqual([]);
  });

  it('sin condiciones elegidas pide elegir', () => {
    expect(resumenDeAplicacion(aplicacionCerrada(), vigentes, conSalario)).toContain('al menos una');
  });

  it('avisa que las ajustadas pierden sus ajustes', () => {
    const edicion = { ...aplicacionCerrada(), vigenteDesde: '2026-12-15', elegidas: ['c1', 'c2'] };
    const resumen = resumenDeAplicacion(edicion, vigentes, conSalario);
    expect(resumen).toContain('2 condiciones');
    expect(resumen).toContain('perderá el tipo de pago, la clase de trabajo, el salario y los conceptos del puesto');
  });

  it('manda la clave de idempotencia con lo elegido', () => {
    const edicion = { ...aplicacionCerrada(), vigenteDesde: '2026-12-15', elegidas: ['c1'] };
    expect(datosDeAplicacion(edicion, 'clave')).toMatchObject({ condicionIds: ['c1'], claveDeIdempotencia: 'clave' });
  });

  it('con un puesto sin salario nadie cambia de salario y el resumen lo dice', () => {
    expect(cambiaElSalario(conSalarioHoy, sinSalario)).toBe(false);
    expect(cambiaElSalario(conSalarioHoy, { salarioBase: '3500.00', unidadDelSalario: 'mes' })).toBe(true);
    const edicion = { ...aplicacionCerrada(), elegidas: ['c1', 'c2'] };
    const resumen = resumenDeAplicacion(edicion, vigentes, sinSalario);
    expect(resumen).not.toContain('el salario,');
    expect(resumen).toContain('conserva su salario');
    expect(resumen).toContain('perderá el tipo de pago, la clase de trabajo y los conceptos del puesto');
    expect(queSePierde(sinSalario)).not.toContain('salario');
  });
});
