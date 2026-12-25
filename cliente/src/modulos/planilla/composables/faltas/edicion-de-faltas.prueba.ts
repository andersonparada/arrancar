import { describe, expect, it } from 'vitest';
import { ausenciaDe, textoDeFaltasEnPlanilla } from './edicion-de-faltas';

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

  it('la planilla avisa cuántas quedan, y nada si no hay', () => {
    expect(textoDeFaltasEnPlanilla(0)).toBeNull();
    expect(textoDeFaltasEnPlanilla(1)).toContain('1 falta o permiso ');
    expect(textoDeFaltasEnPlanilla(3)).toContain('3 faltas o permisos');
  });
});
