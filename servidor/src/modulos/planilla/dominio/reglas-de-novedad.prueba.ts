import { describe, expect, it } from 'vitest';
import type { DatosDeNovedad } from './datos-de-novedad.js';
import { ConceptoNoSirveParaLaNovedad, NovedadInvalida } from './errores-de-novedad.js';
import {
  exigirConceptoDeLaClase,
  horasOrdinariasDelDia,
  validarNovedad,
  type LimitesDeNovedad,
} from './reglas-de-novedad.js';

const CONCEPTO = 'c0000000-0000-4000-8000-000000000001';

/** Una jornada diurna (8 horas), tope de 12 horas totales (CT art. 122) y nada registrado todavía. */
const limites = (cambios: Partial<LimitesDeNovedad> = {}): LimitesDeNovedad => ({
  diasDelPeriodo: 7,
  jornadaTotalMaxima: 1200,
  horasOrdinarias: 800,
  diasRegistrados: 0,
  horasRegistradas: 0,
  horasEnDescanso: 0,
  diasQueAdmiteElDescanso: 0,
  ...cambios,
});

const novedad = (cambios: Partial<DatosDeNovedad>): DatosDeNovedad => ({
  trabajadorId: 't0000000-0000-4000-8000-000000000001',
  fecha: '2026-01-14',
  clase: 'dias',
  motivoDeAusencia: null,
  conceptoId: CONCEPTO,
  cantidad: '1',
  monto: null,
  observaciones: null,
  ...cambios,
});

describe('topes de las novedades (S14)', () => {
  it('días: un día o medio día por persona y fecha', () => {
    expect(validarNovedad(novedad({ cantidad: '1' }), limites()).cantidad).toBe('1.00');
    expect(validarNovedad(novedad({ cantidad: '0.5' }), limites()).cantidad).toBe('0.50');
    expect(() => validarNovedad(novedad({ cantidad: '1.5' }), limites())).toThrow(NovedadInvalida);
    expect(() => validarNovedad(novedad({ cantidad: '0.3' }), limites())).toThrow(NovedadInvalida);
    expect(() => validarNovedad(novedad({ cantidad: '0' }), limites())).toThrow(NovedadInvalida);
  });

  it('días: no pasan de un día en la misma fecha contando lo ya registrado', () => {
    expect(() => validarNovedad(novedad({ cantidad: '0.5' }), limites({ diasRegistrados: 100 }))).toThrow(
      NovedadInvalida,
    );
    expect(() => validarNovedad(novedad({ cantidad: '0.5' }), limites({ diasRegistrados: 50 }))).not.toThrow();
  });

  it('horas: la jornada de 8 más las extra no pasan de 12', () => {
    expect(validarNovedad(novedad({ clase: 'horas', cantidad: '4' }), limites()).cantidad).toBe('4.00');
    expect(() => validarNovedad(novedad({ clase: 'horas', cantidad: '4.01' }), limites())).toThrow(NovedadInvalida);
    expect(() =>
      validarNovedad(novedad({ clase: 'horas', cantidad: '2.5' }), limites({ horasRegistradas: 200 })),
    ).toThrow(NovedadInvalida);
    expect(() =>
      validarNovedad(novedad({ clase: 'horas', cantidad: '2' }), limites({ horasRegistradas: 200 })),
    ).not.toThrow();
  });

  it('horas: una jornada nocturna de 6 horas admite hasta 6 extra', () => {
    const nocturna = limites({ horasOrdinarias: horasOrdinariasDelDia('nocturna', null) });

    expect(() => validarNovedad(novedad({ clase: 'horas', cantidad: '6' }), nocturna)).not.toThrow();
    expect(() => validarNovedad(novedad({ clase: 'horas', cantidad: '6.5' }), nocturna)).toThrow(NovedadInvalida);
  });

  it('horas ordinarias por jornada: diurna 8, mixta 7, nocturna 6 y parcial = horas semanales entre 6', () => {
    expect(horasOrdinariasDelDia('diurna', null)).toBe(800);
    expect(horasOrdinariasDelDia('mixta', null)).toBe(700);
    expect(horasOrdinariasDelDia('nocturna', null)).toBe(600);
    expect(horasOrdinariasDelDia('parcial', '24')).toBe(400);
  });

  it('ausencias: llevan motivo, no concepto y no pasan de los días del período', () => {
    const ausencia = novedad({ clase: 'ausencia', conceptoId: null, motivoDeAusencia: 'injustificada', cantidad: '2' });

    expect(validarNovedad(ausencia, limites()).cantidad).toBe('2.00');
    expect(() => validarNovedad({ ...ausencia, cantidad: '8' }, limites())).toThrow(NovedadInvalida);
    expect(() => validarNovedad({ ...ausencia, motivoDeAusencia: null }, limites())).toThrow(NovedadInvalida);
    expect(() => validarNovedad({ ...ausencia, conceptoId: CONCEPTO }, limites())).toThrow(NovedadInvalida);
    expect(() => validarNovedad(novedad({ motivoDeAusencia: 'injustificada' }), limites())).toThrow(NovedadInvalida);
  });

  it('unidades: un número positivo', () => {
    expect(validarNovedad(novedad({ clase: 'unidades', cantidad: '12.5' }), limites()).cantidad).toBe('12.50');
    expect(() => validarNovedad(novedad({ clase: 'unidades', cantidad: '-1' }), limites())).toThrow(NovedadInvalida);
  });

  it('monto: en texto con dos decimales, sin cantidad, y las demás clases no lo llevan', () => {
    const monto = novedad({ clase: 'monto', cantidad: null, monto: '250.5' });

    expect(validarNovedad(monto, limites())).toMatchObject({ monto: '250.50', cantidad: null });
    expect(() => validarNovedad({ ...monto, monto: '0' }, limites())).toThrow(NovedadInvalida);
    expect(() => validarNovedad({ ...monto, monto: '1.234' }, limites())).toThrow(NovedadInvalida);
    expect(() => validarNovedad({ ...monto, cantidad: '1' }, limites())).toThrow(NovedadInvalida);
    expect(() => validarNovedad(novedad({ monto: '10' }), limites())).toThrow(NovedadInvalida);
  });

  it('rechaza una fecha que no existe y unas observaciones demasiado largas', () => {
    expect(() => validarNovedad(novedad({ fecha: '2026-02-30' }), limites())).toThrow(NovedadInvalida);
    expect(() => validarNovedad(novedad({ observaciones: 'x'.repeat(301) }), limites())).toThrow(NovedadInvalida);
  });
});

describe('concepto de la novedad', () => {
  const concepto = { formaDeCalculo: 'por_hora', tipo: 'ingreso', activo: true } as const;

  it('exige un ingreso activo con la forma de cálculo de la clase', () => {
    expect(() => exigirConceptoDeLaClase('horas', concepto)).not.toThrow();
    expect(() => exigirConceptoDeLaClase('dias', concepto)).toThrow(ConceptoNoSirveParaLaNovedad);
    expect(() => exigirConceptoDeLaClase('horas', { ...concepto, tipo: 'descuento' })).toThrow(
      ConceptoNoSirveParaLaNovedad,
    );
    expect(() => exigirConceptoDeLaClase('horas', { ...concepto, activo: false })).toThrow(
      ConceptoNoSirveParaLaNovedad,
    );
    expect(() => exigirConceptoDeLaClase('ausencia', concepto)).not.toThrow();
  });
});

describe('trabajo en descanso o asueto (PL-ASU)', () => {
  const enDescanso = (cantidad: string) => novedad({ clase: 'horas_en_descanso_o_asueto', cantidad });

  it('las horas no suman la jornada: hasta el total máximo de la ley', () => {
    expect(validarNovedad(enDescanso('12'), limites()).cantidad).toBe('12.00');
    expect(() => validarNovedad(enDescanso('12.5'), limites())).toThrow(NovedadInvalida);
  });

  it('no conviven con un día común en la fecha, salvo la mañana de un medio asueto', () => {
    const conDia = limites({ diasRegistrados: 100 });
    const medioAsueto = limites({ diasRegistrados: 50, diasQueAdmiteElDescanso: 50 });

    expect(() => validarNovedad(enDescanso('8'), conDia)).toThrow('Anule ese día');
    expect(() => validarNovedad(enDescanso('8'), medioAsueto)).not.toThrow();
    expect(() => validarNovedad(enDescanso('8.5'), medioAsueto)).toThrow(NovedadInvalida);
    expect(() => validarNovedad(novedad({ cantidad: '1' }), limites({ horasEnDescanso: 800 }))).toThrow(
      'ya tiene horas con recargo',
    );
    const manana = limites({ horasEnDescanso: 400, diasQueAdmiteElDescanso: 50 });
    expect(() => validarNovedad(novedad({ cantidad: '0.5' }), manana)).not.toThrow();
  });

  it('las horas extra cuentan las que ya tienen recargo para no pasar de 12', () => {
    const extra = (cantidad: string) => novedad({ clase: 'horas', cantidad });
    const conRecargo = limites({ horasEnDescanso: 800 });

    expect(() => validarNovedad(extra('4'), conRecargo)).not.toThrow();
    expect(() => validarNovedad(extra('4.5'), conRecargo)).toThrow(NovedadInvalida);
    expect(() => validarNovedad(enDescanso('4.5'), conRecargo)).toThrow(NovedadInvalida);
  });

  it('solo con su concepto de sistema', () => {
    const concepto = { formaDeCalculo: 'sistema', tipo: 'ingreso', activo: true } as const;
    const con = (claveDeSistema: string) => () =>
      exigirConceptoDeLaClase('horas_en_descanso_o_asueto', { ...concepto, claveDeSistema });

    expect(con('trabajo_en_descanso_o_asueto')).not.toThrow();
    expect(con('septimo_dia')).toThrow(ConceptoNoSirveParaLaNovedad);
  });
});
