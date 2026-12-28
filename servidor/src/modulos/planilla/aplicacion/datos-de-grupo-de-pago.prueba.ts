import { describe, expect, it } from 'vitest';
import { GrupoDePagoInvalido } from '../dominio/grupo-de-pago.js';
import { datosDeGrupoDePago } from './datos-de-grupo-de-pago.js';
import type { SolicitudDeGrupoDePago } from './dto/grupo-de-pago.dto.js';

const solicitud = (cambios: Partial<SolicitudDeGrupoDePago>): SolicitudDeGrupoDePago => ({
  codigo: 'G-1',
  nombre: 'Grupo',
  periodicidad: 'mensual',
  localidadId: null,
  activo: true,
  ...cambios,
});

const anclaDe = (cambios: Partial<SolicitudDeGrupoDePago>) => datosDeGrupoDePago(solicitud(cambios)).fechaAncla;

describe('la fecha ancla que se guarda de un grupo de pago', () => {
  it.each(['quincenal', 'mensual'] as const)('en uno %s sale del día de descanso, no de la fecha', (periodicidad) => {
    expect(anclaDe({ periodicidad, fechaAncla: '2026-08-01' })).toBe('2024-01-01');
    expect(anclaDe({ periodicidad, diaDeDescanso: 3 })).toBe('2024-01-04');
  });

  it.each(['01', '02', '03', '04', '05', '06', '07'])(
    'una fecha de cualquier día de la semana (el %s de agosto) no mueve el domingo',
    (dia) => {
      expect(anclaDe({ fechaAncla: `2026-08-${dia}` })).toBe('2024-01-01');
      expect(anclaDe({ periodicidad: 'quincenal', fechaAncla: `2026-08-${dia}` })).toBe('2024-01-01');
    },
  );

  it('en semanales y catorcenales es la que se escribe, y es obligatoria', () => {
    expect(anclaDe({ periodicidad: 'catorcenal', fechaAncla: '2026-03-07', diaDeDescanso: 0 })).toBe('2026-03-07');
    expect(() => anclaDe({ periodicidad: 'semanal' })).toThrow(GrupoDePagoInvalido);
  });

  it('al cambiar un grupo, con el mismo descanso el ancla no se mueve', () => {
    const anterior = { periodicidad: 'mensual' as const, fechaAncla: '2026-01-05' };

    expect(datosDeGrupoDePago(solicitud({}), anterior).fechaAncla).toBe('2026-01-05');
    expect(datosDeGrupoDePago(solicitud({ diaDeDescanso: 0 }), anterior).fechaAncla).toBe('2026-01-05');
    expect(datosDeGrupoDePago(solicitud({ diaDeDescanso: 5 }), anterior).fechaAncla).toBe('2024-01-06');
  });
});
