import { describe, expect, it } from 'vitest';
import { avisoDelFiniquitoPendiente, mesesDesdeElFin, pasoElPlazoDelFiniquito } from './finiquito-pendiente.js';

const relacion = (cambios: Partial<Parameters<typeof avisoDelFiniquitoPendiente>[0]> = {}) => ({
  fechaDeFin: '2025-03-10',
  diasParaPagar: 0,
  estado: 'sin_finiquito' as const,
  ...cambios,
});

describe('finiquito pendiente', () => {
  it('una relación terminada el año pasado sin finiquito sigue avisando', () => {
    expect(avisoDelFiniquitoPendiente(relacion(), '2026-12-15')).toBe('relacion_terminada_sin_finiquito');
  });

  it('el finiquito aprobado sin pagar sigue saliendo, con su propio aviso', () => {
    expect(avisoDelFiniquitoPendiente(relacion({ estado: 'aprobado_sin_pagar' }), '2026-12-15')).toBe(
      'finiquito_sin_pagar',
    );
  });

  it('un finiquito liquidado no avisa', () => {
    expect(avisoDelFiniquitoPendiente(relacion({ estado: 'liquidado' }), '2026-12-15')).toBeNull();
  });

  it('respeta los días para pagar: con 5 días, el quinto día todavía no avisa', () => {
    const datos = relacion({ fechaDeFin: '2026-12-01', diasParaPagar: 5 });

    expect(avisoDelFiniquitoPendiente(datos, '2026-12-05')).toBeNull();
    expect(avisoDelFiniquitoPendiente(datos, '2026-12-06')).toBe('relacion_terminada_sin_finiquito');
    expect(pasoElPlazoDelFiniquito(datos, '2026-12-06')).toBe(true);
  });

  it('cuenta meses completos desde el fin', () => {
    expect(mesesDesdeElFin('2024-12-15', '2026-12-15')).toBe(24);
    expect(mesesDesdeElFin('2024-12-16', '2026-12-15')).toBe(23);
  });
});
