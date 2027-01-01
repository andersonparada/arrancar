import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GoceCalculado } from '../../servicios/vacaciones.api';
import { avisoDeDosMeses, avisosDelGoce, dias, filasDelGoce, textoDeLosCruces, textoDelPago } from './textos-del-goce';

const goce: GoceCalculado = {
  primerDia: '2027-03-25',
  ultimoDia: '2027-04-02',
  regreso: '2027-04-03',
  diasCalendario: 9,
  diasHabiles: '6',
  dias: [{ fecha: '2027-03-28', tipo: 'descanso' }],
  saldo: null,
  parte: 2,
  cruces: [],
  avisos: [{ codigo: 'goce_partido', detalle: '2' }],
  pago: null,
};

beforeEach(() => setActivePinia(createPinia()));

describe('lo que dice la ventana de vacaciones', () => {
  it('traduce los avisos y avisa del cambio de mes solo si se paga aparte', () => {
    expect(avisosDelGoce(goce)[0]).toContain('parte 2');
    expect(avisoDeDosMeses(goce, 'planilla')).toContain('IGSS');
    expect(avisoDeDosMeses(goce, 'con_su_sueldo')).toBeNull();
  });

  it('dice cuánto se le debe además a quien goza con su sueldo', () => {
    const conComplemento = { ...goce, avisos: [{ codigo: 'goce_con_complemento', detalle: '1586.67' }] };
    const [texto] = avisosDelGoce(conComplemento);
    expect(texto).toContain('1,586.67');
    expect(texto).toContain('planilla de vacaciones');
  });

  it('explica las fechas y lo pendiente sin inventarlo', () => {
    const filas = Object.fromEntries(filasDelGoce(goce).map((f) => [f.etiqueta, f.valor]));
    expect(filas['Pendientes de años cumplidos']).toBe('No se sabe');
    expect(filas['Descansos y asuetos']).toContain('28');
  });

  it('dice qué se cruza', () => {
    expect(textoDeLosCruces(goce)).toBeNull();
    expect(textoDeLosCruces({ ...goce, cruces: [{ fecha: '2027-03-26', tipo: 'trabajo' }] })).toContain('trabajo');
  });

  it('sin montos o sin pago aparte no dice dinero', () => {
    expect(textoDelPago(null, 'planilla')).toBeNull();
  });
});

describe('los días', () => {
  it('se ven con los decimales que tienen, hasta dos', () => {
    expect(dias('17.00')).toBe('17 días');
    expect(dias('6.50')).toBe('6.5 días');
    expect(dias('6.75')).toBe('6.75 días');
    expect(dias(1)).toBe('1 día');
  });
});

it('el séptimo que falta se dice con su cifra y dónde se paga', () => {
  const goce = {
    avisos: [
      { codigo: 'septimo_se_paga_en_vacaciones', detalle: '64.71' },
      { codigo: 'septimo_se_paga_en_complementaria', detalle: '64.71' },
    ],
  } as unknown as Parameters<typeof avisosDelGoce>[0];
  const [deVacaciones, deComplementaria] = avisosDelGoce(goce);

  expect(deVacaciones).toContain('64.71. Se paga en la planilla de vacaciones.');
  expect(deComplementaria).toContain('complementaria');
});
