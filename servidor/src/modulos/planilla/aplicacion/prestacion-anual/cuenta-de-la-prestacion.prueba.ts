import { describe, expect, it } from 'vitest';
import { avisosParaQuienVeNovedades } from '../dto/avisos-de-novedades.js';
import { cuentaDeLaPrestacion, type DatosDeLaCuenta } from './cuenta-de-la-prestacion.js';

const datos = (cambios: Partial<DatosDeLaCuenta> = {}): DatosDeLaCuenta => ({
  metodo: 'doceava',
  desde: '2026-07-01',
  hasta: '2027-06-30',
  dias: 365,
  suspendidos: 0,
  sinDeclarar: false,
  cerradoAlCorte: false,
  ganado: 4_480_580,
  salarioUsado: 373_382,
  calculado: 373_382,
  yaPagado: 50_000,
  aPagar: 323_382,
  ...cambios,
});

const renglones = (cambios: Partial<DatosDeLaCuenta> = {}, verMontos = true) =>
  cuentaDeLaPrestacion(datos(cambios), { verMontos }).map(({ rotulo, texto, monto }) => [rotulo, texto ?? monto]);

describe('cómo se calculó la prestación', () => {
  it('a quien promedia le dice lo ganado, su doceava, lo ya pagado y lo que falta', () => {
    expect(renglones()).toEqual([
      ['Tiempo que cuenta', null],
      ['Días que cuentan', '365'],
      ['Días suspendidos', 'Ninguno'],
      ['Salario ganado en el período', '44805.80'],
      ['Promedio mensual (lo ganado ÷ 12)', '3733.82'],
      ['Le corresponde del período', '3733.82'],
      ['Ya pagado', '500.00'],
      ['Falta pagar', '3233.82'],
    ]);
  });

  it('dice si la suspensión se sacó del promedio o si no la han declarado', () => {
    expect(renglones({ suspendidos: 84 })).toContainEqual(['Promedio mensual sin los días suspendidos', '3733.82']);
    expect(renglones({ sinDeclarar: true })).toContainEqual(['Días suspendidos', 'Sin declarar']);
    expect(renglones({ suspendidos: 365 })).toContainEqual([
      'Último salario (estuvo suspendido todo el tiempo)',
      '3733.82',
    ]);
  });

  it('con sueldo fijo dice los días suspendidos y qué hicieron con la cifra', () => {
    expect(renglones({ metodo: 'salario_vigente', suspendidos: 60 })).toContainEqual([
      'Días suspendidos',
      '60 (no bajan este pago)',
    ]);
    expect(renglones({ metodo: 'promedio', suspendidos: 60 })).toContainEqual([
      'Días suspendidos',
      '60 (no se corrigió el promedio por ellos)',
    ]);
  });

  it('si el cómputo no guardó los días suspendidos, no dice «Ninguno»', () => {
    const rotulos = renglones({ metodo: 'salario_vigente', suspendidos: null }).map(([rotulo]) => rotulo);

    expect(rotulos).not.toContain('Días suspendidos');
  });

  it('con el período cerrado por el saldo inicial solo muestra lo pendiente', () => {
    const rotulos = renglones({ cerradoAlCorte: true }).map(([rotulo]) => rotulo);

    expect(rotulos).toContain('Pendiente según el saldo inicial');
    expect(rotulos).not.toContain('Salario ganado en el período');
  });

  it('sin ver montos no sale ninguna cifra de dinero', () => {
    expect(renglones({}, false).map(([rotulo]) => rotulo)).toEqual([
      'Tiempo que cuenta',
      'Días que cuentan',
      'Días suspendidos',
    ]);
  });
});

describe('los avisos que salen de las novedades', () => {
  const avisos = [{ codigo: 'permiso_sin_goce_en_el_periodo' }, { codigo: 'pago_atrasado' }];

  it('el del permiso sin goce solo lo ve quien ve novedades', () => {
    expect(avisosParaQuienVeNovedades(avisos, { verNovedades: true })).toEqual(avisos);
    expect(avisosParaQuienVeNovedades(avisos, {})).toEqual([{ codigo: 'pago_atrasado' }]);
  });
});
