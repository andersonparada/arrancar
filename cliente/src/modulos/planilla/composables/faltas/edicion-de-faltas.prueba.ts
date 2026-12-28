import { describe, expect, it } from 'vitest';
import { AYUDA_DE_FALTAS, ausenciaDe, textoDeFaltasEnPlanilla } from './edicion-de-faltas';

const falta = {
  asistenciaId: 'a',
  diaId: 'd',
  trabajadorId: 't',
  nombre: 'Ana',
  codigo: 'T1',
  fecha: '2026-03-02',
  cuadrilla: 'Corte',
  situacion: 'falto' as const,
};

describe('faltas por clasificar', () => {
  it('registra una ausencia de un día con el motivo elegido', () => {
    expect(ausenciaDe(falta, 'injustificada')).toEqual({
      trabajadorId: 't',
      fecha: '2026-03-02',
      clase: 'ausencia',
      motivoDeAusencia: 'injustificada',
      cantidad: '1',
    });
  });

  it('solo manda «no le tocaba» al descanso o al eventual; al de planta sin trabajo se le paga', () => {
    expect(AYUDA_DE_FALTAS).toContain('es eventual y ese día no se le llamó');
    expect(AYUDA_DE_FALTAS).not.toContain('(no se le llamó o le tocaba descanso)');
    expect(AYUDA_DE_FALTAS).toContain('de planta y la empresa no le dio trabajo, ese día se le paga');
    expect(AYUDA_DE_FALTAS).toContain('«Permiso con goce de sueldo»');
  });

  it('la planilla avisa cuántas quedan, y nada si no hay', () => {
    expect(textoDeFaltasEnPlanilla(0)).toBeNull();
    expect(textoDeFaltasEnPlanilla(1)).toContain('1 falta o permiso ');
    expect(textoDeFaltasEnPlanilla(3)).toContain('3 faltas o permisos');
    expect(textoDeFaltasEnPlanilla(1, true)).toContain('a nadie se le quita el séptimo');
  });
});
