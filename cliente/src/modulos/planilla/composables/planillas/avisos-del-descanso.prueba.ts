import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { gravedadDeAviso, textoDeAvisoDeRecibo } from './avisos-de-recibo';

describe('avisos del día de descanso y del asueto', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('el monto fijo de un mixto nombra el concepto', () => {
    expect(textoDeAvisoDeRecibo('sueldo_de_mixto_sin_descanso', { detalle: 'Sueldo ordinario' })).toBe(
      '«Sueldo ordinario» todavía no incluye el pago del día de descanso para quien cobra por jornal, tarea o mixto. Revíselo antes de aprobar.',
    );
  });

  it('la comisión dice lo que acordó la decisión', () => {
    expect(textoDeAvisoDeRecibo('comision_sin_descanso', { detalle: null })).toBe(
      'Esta comisión no trae aparte el pago del día de descanso. Consúltelo con su contador antes de aprobar.',
    );
    expect(gravedadDeAviso('comision_sin_descanso')).toBe('revisar');
  });

  it('el asueto dice su fecha; agrupado, va sin ella', () => {
    expect(textoDeAvisoDeRecibo('asueto_al_minimo', { detalle: '2027-01-01' })).toContain('01/01/2027');
    expect(textoDeAvisoDeRecibo('asueto_bajo_el_minimo')).not.toContain('2027');
  });

  it('el grupo con otra semana pide revisar el séptimo', () => {
    expect(textoDeAvisoDeRecibo('septimo_de_grupo_con_otra_semana', { detalle: null })).toContain(
      'semanas que empiezan otro día',
    );
    expect(gravedadDeAviso('septimo_de_grupo_con_otra_semana')).toBe('revisar');
  });

  it('el primer día de incapacidad pide revisar maternidad y accidente', () => {
    const texto = textoDeAvisoDeRecibo('primer_dia_de_incapacidad', { detalle: '2027-03-01' });

    expect(texto).toContain('maternidad');
    expect(texto).toContain('accidente');
    expect(texto).toContain('Q0.00');
    expect(gravedadDeAviso('primer_dia_de_incapacidad')).toBe('revisar');
    expect(gravedadDeAviso('asueto_en_incapacidad_pagado')).toBe('revisar');
    expect(textoDeAvisoDeRecibo('primer_dia_ya_pagado', { detalle: '2027-03-01' })).toContain('01/03/2027');
  });
});
