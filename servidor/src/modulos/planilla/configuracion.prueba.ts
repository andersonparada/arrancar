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
        'planilla.relaciones.dias_sin_actividad',
        'planilla.antiguedad.dias_de_hueco_que_no_cortan',
        'planilla.antiguedad.dias_de_hueco_minimo',
        'planilla.finiquito.habilitado',
        'planilla.finiquito.prestaciones',
        'planilla.finiquito.base_de_aguinaldo_y_bono14',
        'planilla.finiquito.periodo_anterior',
        'planilla.finiquito.divisor_anual',
        'planilla.finiquito.dias_para_pagar',
        'planilla.finiquito.vacaciones_con_minimo_de_dias',
        'planilla.vacaciones.empresa_agricola_art_134',
      ]),
    );
    for (const { clave, niveles } of configuracionDePlanilla) {
      // El tope de la instalación para el hueco de la antigüedad no se baja en la empresa (§23.7.6).
      const soloInstalacion = [
        'planilla.antiguedad.dias_de_hueco_minimo',
        'planilla.finiquito.vacaciones_con_minimo_de_dias',
      ];
      const esperados = soloInstalacion.includes(clave) ? ['instalacion'] : ['empresa', 'instalacion'];
      expect(niveles, clave).toEqual(esperados);
    }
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

  it('los días sin actividad van de 7 a 365 (30 por omisión) y el hueco de la antigüedad no se evalúa mientras sea nulo', () => {
    const sinActividad = definicion('planilla.relaciones.dias_sin_actividad');
    expect(sinActividad.predeterminado).toBe(30);
    expect([6, 7, 365, 366].map((dias) => sinActividad.esquema.safeParse(dias).success)).toEqual([
      false,
      true,
      true,
      false,
    ]);
    for (const clave of [
      'planilla.antiguedad.dias_de_hueco_que_no_cortan',
      'planilla.antiguedad.dias_de_hueco_minimo',
    ]) {
      expect(definicion(clave).predeterminado, clave).toBeNull();
      expect(definicion(clave).esquema.safeParse(15).success, clave).toBe(true);
      expect(definicion(clave).esquema.safeParse(-1).success, clave).toBe(false);
      expect(definicion(clave).auditada, clave).toBe(true);
    }
  });
});
