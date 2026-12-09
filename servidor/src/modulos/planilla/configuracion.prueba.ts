import { describe, expect, it } from 'vitest';
import { configuracionDePlanilla } from './configuracion.js';

const definicion = (clave: string) => {
  const encontrada = configuracionDePlanilla.find((c) => c.clave === clave);
  if (encontrada === undefined) throw new Error(`No hay ${clave}`);
  return encontrada;
};

describe('configuración de Planilla', () => {
  it('declara los ajustes del motor de cálculo, solo con niveles empresa e instalación', () => {
    const claves = configuracionDePlanilla.map(({ clave }) => clave);

    expect(claves).toEqual(
      expect.arrayContaining([
        'planilla.calculo.dias_por_mes',
        'planilla.provisiones.indemnizacion',
        'planilla.contingencia.cuotas_omitidas',
        'planilla.septimo.dias_de_la_semana',
        'planilla.bonificacion.jornada_parcial',
        'planilla.sin_dpi.dias_por_anio',
      ]),
    );
    for (const { niveles } of configuracionDePlanilla) expect(niveles).toEqual(['empresa', 'instalacion']);
  });

  it('cada predeterminado cumple su propio esquema', () => {
    for (const { clave, esquema, predeterminado } of configuracionDePlanilla) {
      expect(esquema.safeParse(predeterminado).success, clave).toBe(true);
    }
  });

  it('lo que cambia un cálculo legal o apaga un control es auditado', () => {
    for (const clave of [
      'planilla.provisiones.indemnizacion',
      'planilla.contingencia.cuotas_omitidas',
      'planilla.septimo.dias_de_la_semana',
      'planilla.bonificacion.jornada_parcial',
      'planilla.sin_dpi.dias_por_anio',
    ]) {
      expect(definicion(clave).auditada, clave).toBe(true);
    }
  });

  it('el séptimo solo admite 5 o 6 días y el mes comercial, 30 o los reales', () => {
    expect(definicion('planilla.septimo.dias_de_la_semana').esquema.safeParse(7).success).toBe(false);
    expect(definicion('planilla.septimo.dias_de_la_semana').esquema.safeParse(5).success).toBe(true);
    expect(definicion('planilla.calculo.dias_por_mes').esquema.safeParse(31).success).toBe(false);
    expect(definicion('planilla.calculo.dias_por_mes').esquema.safeParse('reales').success).toBe(true);
  });
});
