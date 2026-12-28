import { describe, expect, it } from 'vitest';
import {
  avisoDelDescanso,
  ayudaDelDescanso,
  descansoDeLaFecha,
  diasQueDescansa,
  OPCIONES_DE_DESCANSO,
  pideFecha,
} from './descanso-del-grupo';

describe('el día de descanso en la pantalla del grupo', () => {
  it('ofrece los siete días, con el domingo primero', () => {
    expect(OPCIONES_DE_DESCANSO).toHaveLength(7);
    expect(OPCIONES_DE_DESCANSO[0]).toEqual({ valor: 0, texto: 'Domingo' });
  });

  it('pide fecha solo en semanales y catorcenales', () => {
    expect(['semanal', 'catorcenal', 'quincenal', 'mensual'].map(pideFecha)).toEqual([true, true, false, false]);
  });

  it('el día anterior a la fecha de inicio es el descanso', () => {
    expect(descansoDeLaFecha('2026-03-02')).toBe(0);
    expect(descansoDeLaFecha('2026-03-07')).toBe(5);
    expect(descansoDeLaFecha('')).toBeNull();
  });

  it('avisa solo si no es domingo', () => {
    expect(avisoDelDescanso('2026-03-02', 6)).toBeNull();
    expect(avisoDelDescanso('2026-03-07', 6)).toContain('descansa viernes');
  });

  it('con semana de cinco días nombra los dos', () => {
    expect(diasQueDescansa(0, 5)).toBe('sábado y domingo');
    expect(ayudaDelDescanso(0, 5)).toBe('Descansa sábado y domingo.');
    expect(ayudaDelDescanso(0, 6)).toBe('La semana de trabajo empieza el lunes.');
  });
});
