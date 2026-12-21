import { describe, expect, it } from 'vitest';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import {
  compararConElMinimo,
  pisoDeLasVacaciones,
  type OrdinarioDeLaVentanaDelSalario as VentanaDelSalario,
} from './minimo-del-finiquito.js';

describe('finiquito: gana el mínimo o menos', () => {
  const MINIMO_DIARIO = 10_000;
  const dia = (salarioBase: number) => ({ unidadDelSalario: 'dia', salarioBase });
  const compara = (condicion: Parameters<typeof compararConElMinimo>[0], ventana = null as VentanaDelSalario | null) =>
    compararConElMinimo(condicion, MINIMO_DIARIO, ventana);

  it('un jornal se compara con el mínimo diario', () => {
    expect(compara(dia(10_000))).toBe('no_supera');
    expect(compara(dia(10_001))).toBe('supera');
  });

  it('un sueldo mensual se compara con el mínimo mensual: el diario por 365/12', () => {
    expect(compara({ unidadDelSalario: 'mes', salarioBase: 304_166 })).toBe('no_supera');
    expect(compara({ unidadDelSalario: 'mes', salarioBase: 304_167 })).toBe('supera');
  });

  it('sin mínimo o sin salario ni datos no se adivina', () => {
    expect(compararConElMinimo(dia(1), null)).toBe('desconocido');
    expect(compara({ unidadDelSalario: null, salarioBase: null })).toBe('desconocido');
  });

  it('por hora se lleva a salario diario con las horas de la jornada: 8 diurna, 7 mixta, 6 nocturna', () => {
    const porHora = (jornada: string, salarioBase: number) => ({ unidadDelSalario: 'hora', salarioBase, jornada });

    expect(compara(porHora('diurna', 1_250))).toBe('no_supera');
    expect(compara(porHora('diurna', 1_251))).toBe('supera');
    expect(compara(porHora('mixta', 1_428))).toBe('no_supera');
    expect(compara(porHora('mixta', 1_429))).toBe('supera');
    expect(compara(porHora('nocturna', 1_667))).toBe('supera');
    expect(compara({ unidadDelSalario: 'hora', salarioBase: 1_000 })).toBe('no_supera');
  });

  it('a destajo se compara lo ordinario de la ventana entre los días efectivamente trabajados', () => {
    const destajo = { unidadDelSalario: null, salarioBase: null };

    expect(compara(destajo, { centavos: 200_000, diasTrabajados: '20.00' })).toBe('no_supera');
    expect(compara(destajo, { centavos: 200_020, diasTrabajados: '20.00' })).toBe('supera');
  });

  it('a destajo sin recibos en la ventana o sin días trabajados queda desconocido', () => {
    const destajo = { unidadDelSalario: null, salarioBase: null };

    expect(compara(destajo)).toBe('desconocido');
    expect(compara(destajo, { centavos: 100_000, diasTrabajados: '0.00' })).toBe('desconocido');
  });

  it('la jornada parcial compara en proporción: el mínimo baja con sus horas', () => {
    const parcial = (salarioBase: number) => ({
      unidadDelSalario: 'dia',
      salarioBase,
      jornada: 'parcial',
      horasSemanales: '22.0',
    });

    expect(compara(parcial(5_000))).toBe('no_supera');
    expect(compara(parcial(5_001))).toBe('supera');
  });
});

describe('finiquito: piso de las vacaciones compensadas', () => {
  const vacaciones = (cantidad: string | null) =>
    lineaDe(conceptoDe('vacaciones_compensadas'), { monto: 1, origen: 'sistema', cantidad });

  it('es el mínimo diario por los días compensados', () => {
    expect(pisoDeLasVacaciones([vacaciones('7.50')], 10_000)).toBe(75_000);
  });

  it('sin mínimo o sin días es cero', () => {
    expect(pisoDeLasVacaciones([vacaciones('7.50')], null)).toBe(0);
    expect(pisoDeLasVacaciones([vacaciones(null)], 10_000)).toBe(0);
  });
});
