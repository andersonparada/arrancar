import { describe, expect, it } from 'vitest';
import { fraccion } from '../calculo/fraccion.js';
import { estimarLosRenglones, type TarifasDeLaPersona } from './estimado-de-los-renglones.js';
import { armarPlanDelDia } from './plan-del-dia.js';
import type { PersonaDelDia, RenglonDeLaPersona } from './persona-del-dia.js';

const REGLAS = {
  conceptos: { horasExtra: 'he' },
  jornadaTotalMaxima: 1200,
  repartoDeUnidades: 'partes_iguales',
} as const;

const tarifas = (cambios: Partial<TarifasDeLaPersona> = {}): TarifasDeLaPersona => ({
  condicion: {
    tipoDePago: 'jornal',
    jornada: 'diurna',
    horasSemanales: null,
    actividad: 'agricola',
    salarioBase: 13000,
    unidadDelSalario: 'dia',
  },
  valorDelConceptoPorDia: null,
  minimoDiario: 12636,
  recargo: fraccion(3, 2),
  reglas: { complemento: 'todos', pisoDelJornal: true },
  ...cambios,
});

function renglon(forma: 'dia' | 'destajo', cambios: Partial<RenglonDeLaPersona> = {}): RenglonDeLaPersona {
  const usaJornal = forma === 'dia';
  return {
    tarjeta: 0,
    forma,
    seSumaAlDia: false,
    parte: null,
    horas: null,
    cantidad: forma === 'destajo' ? 4000 : null,
    precio: usaJornal ? null : { id: 'p', precio: '2' },
    deLaForma: {
      id: forma,
      labor: forma,
      forma,
      unidad: usaJornal ? null : 'caja',
      usaJornalDeLaPersona: usaJornal,
      seSumaAlDia: false,
      conceptoId: forma,
      peligrosa: false,
    },
    ...cambios,
  };
}

function estimar(renglones: RenglonDeLaPersona[], cambios: Partial<PersonaDelDia> = {}, de = tarifas()) {
  const persona: PersonaDelDia = {
    trabajadorId: 't',
    nombre: 'Ana',
    situacion: 'presente',
    medioDia: false,
    causa: null,
    horas: null,
    horasExtra: null,
    horasExtraYaAnotadas: 0,
    jornada: 800,
    tipoDePago: 'jornal',
    descanso: 'no',
    conceptoDelJornal: 'jornal',
    renglones,
    ...cambios,
  };
  const tarjetas = renglones.map(() => ({ modoDeCantidad: null, totalDelGrupo: null }));
  const [plan] = armarPlanDelDia([persona], tarjetas, REGLAS);
  return estimarLosRenglones(plan!, de);
}

describe('el estimado de cada renglón', () => {
  it('por día va el jornal, y las horas extra escritas aparte con su recargo', () => {
    expect(estimar([renglon('dia')], { horasExtra: 200 })).toEqual([{ importe: 13000 + 4875, complemento: 0 }]);
  });

  it('lo que las tareas no alcanzan del jornal va como complemento de la labor', () => {
    expect(estimar([renglon('destajo')])).toEqual([{ importe: 8000, complemento: 5000 }]);
  });

  it('el medio día que cortó la empresa no es de la labor', () => {
    expect(estimar([renglon('dia')], { medioDia: true, causa: 'lluvia' })).toEqual([{ importe: 6500, complemento: 0 }]);
  });

  it('sin precio o sin cantidad no se estima', () => {
    expect(estimar([renglon('destajo', { cantidad: null })])).toEqual([{ importe: null, complemento: null }]);
  });

  it('en un asueto o descanso trabajado no se estima: lo revisa la oficina', () => {
    expect(estimar([renglon('dia')], { descanso: 'si' })).toEqual([{ importe: null, complemento: null }]);
  });

  it('con sueldo es el salario entre 30', () => {
    const conSueldo = tarifas({
      condicion: { ...tarifas().condicion, tipoDePago: 'sueldo', salarioBase: 450000, unidadDelSalario: 'mes' },
    });

    expect(estimar([renglon('dia')], { tipoDePago: 'sueldo' }, conSueldo)).toEqual([
      { importe: 15000, complemento: 0 },
    ]);
  });
});
