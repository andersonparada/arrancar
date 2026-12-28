import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GrupoDelBono, PersonaDelBono, ResumenDelBono } from '../../servicios/prestaciones.api';
import {
  avisoDeAtraso,
  cuentasDelResumen,
  fueraDeLaPlanilla,
  gruposDelFiltro,
  loQueSeVaAPreparar,
  opcionesDePeriodo,
  ordenarPersonas,
  periodoPorOmision,
  porQueNoSePrepara,
  problemaDeLaFecha,
  sePuedePreparar,
  textoDeLoQueSeVaAPreparar,
  totalPorPagar,
} from './resumen-de-bono';

const persona = (nombre: string, cambios: Partial<PersonaDelBono> = {}): PersonaDelBono => ({
  trabajadorId: nombre,
  nombre,
  estado: 'por_pagar',
  avisos: [],
  porCorregir: false,
  cuenta: [],
  aPagar: '100.10',
  provisionado: null,
  diferencia: null,
  ...cambios,
});

const grupo = (nombre: string, personas: PersonaDelBono[], cambios: Partial<GrupoDelBono> = {}): GrupoDelBono => ({
  grupoDePagoId: nombre,
  nombre,
  fueraDeAlcance: false,
  planillas: [],
  personas,
  ...cambios,
});

const resumen = (grupos: GrupoDelBono[], cambios: Partial<ResumenDelBono> = {}): ResumenDelBono => ({
  periodo: '2026-07-01',
  hasta: '2027-06-30',
  fechaDePagoPropuesta: '2027-07-09',
  estimado: false,
  registraProvisiones: false,
  grupos,
  fuera: [],
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('el período de la pantalla', () => {
  it('es el que se paga en julio de este año, esté en curso o recién cerrado', () => {
    expect(periodoPorOmision('2027-03-01')).toBe('2026-07-01');
    expect(periodoPorOmision('2027-07-09')).toBe('2026-07-01');
    expect(periodoPorOmision('2027-12-31')).toBe('2026-07-01');
  });

  it('ofrece también el anterior y, desde julio, el que ya empezó', () => {
    expect(opcionesDePeriodo('2027-03-01').map(({ valor }) => valor)).toEqual(['2026-07-01', '2025-07-01']);
    expect(opcionesDePeriodo('2027-08-01').map(({ texto }) => texto)).toEqual([
      'Julio 2027 a junio 2028',
      'Julio 2026 a junio 2027',
      'Julio 2025 a junio 2026',
    ]);
  });
});

describe('las personas', () => {
  const corregir = persona('Zoila', { porCorregir: true, avisos: [{ codigo: 'ordinaria_sin_aprobar' } as never] });
  const avisada = persona('Marta', { avisos: [{ codigo: 'pago_atrasado' } as never] });
  const lista = persona('Ana');
  const pagada = persona('Beto', { estado: 'ya_pagada', aPagar: '0.00' });
  const todo = resumen([grupo('Semanal', [pagada, lista, avisada, corregir])], {
    fuera: [{ trabajadorId: 'x', nombre: 'Xiomara', detalle: 'Terminó' }],
  });

  it('van primero las que hay que corregir, luego las que tienen avisos, y por nombre', () => {
    expect(ordenarPersonas(todo.grupos[0]!.personas).map(({ nombre }) => nombre)).toEqual([
      'Zoila',
      'Marta',
      'Ana',
      'Beto',
    ]);
  });

  it('se cuentan por situación, con las que quedaron fuera entre las que no entran', () => {
    expect(cuentasDelResumen(todo)).toEqual({ todas: 5, por_corregir: 1, listas: 2, no_entran: 2 });
  });

  it('quien además sale en un grupo no se cuenta dos veces y se dice que es por la relación anterior', () => {
    const repetida = { ...todo, fuera: [{ trabajadorId: 'Ana', nombre: 'Ana', detalle: 'Terminó' }] };

    expect(cuentasDelResumen(repetida).todas).toBe(4);
    expect(fueraDeLaPlanilla(repetida)[0]!.detalle).toBe('Por su relación anterior. Terminó');
  });

  it('el filtro deja solo los grupos que tienen a alguien así', () => {
    const conOtro = [...todo.grupos, grupo('Otro', [persona('Carla')])];

    expect(gruposDelFiltro(conOtro, 'por_corregir').map(({ nombre }) => nombre)).toEqual(['Semanal']);
  });

  it('suma al centavo lo que falta pagar, y sin montos no inventa cifras', () => {
    expect(totalPorPagar(todo)).toBe('300.3');
    expect(totalPorPagar(resumen([grupo('S', [persona('A', { aPagar: null })])]))).toBeNull();
  });
});

describe('preparar', () => {
  const planilla = { id: 'p', estado: 'calculada' } as never;
  const conPago = resumen([
    grupo('Semanal', [persona('A', { porCorregir: true }), persona('B')], { planillas: [planilla] }),
    grupo('Quincenal', [persona('C', { estado: 'ya_pagada' })]),
    grupo('Ajeno', [], { fueraDeAlcance: true }),
  ]);

  it('dice cuántas planillas, personas y cuánto, y qué se recalcula', () => {
    const plan = loQueSeVaAPreparar(conPago);

    expect(plan).toMatchObject({ planillas: 1, personas: 2, porCorregir: 1, seRecalculan: 1 });
    expect(plan.gruposFueraDeAlcance).toEqual(['Ajeno']);
    expect(textoDeLoQueSeVaAPreparar(plan)).toContain('1 planilla, una por grupo de pago, con 2 personas por');
  });

  it('con el período abierto o sin nadie por pagar no se puede, y dice por qué', () => {
    expect(sePuedePreparar(conPago)).toBe(true);
    expect(porQueNoSePrepara(resumen([], { estimado: true }))).toContain('estimadas');
    expect(porQueNoSePrepara(resumen([]))).toBe('No hay a quién pagarle este período.');
  });

  it('la fecha va después del cierre y avisa si pasa del 15 de julio', () => {
    expect(problemaDeLaFecha('2027-06-30', conPago)).toContain('después del');
    expect(problemaDeLaFecha('', conPago)).toBe('Escriba la fecha de pago.');
    expect(problemaDeLaFecha('2027-07-09', conPago)).toBeNull();
    expect(avisoDeAtraso('2027-07-15', conPago)).toBeNull();
    expect(avisoDeAtraso('2027-07-16', conPago)).toContain('a más tardar');
  });
});
