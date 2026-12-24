import { describe, expect, it } from 'vitest';
import { fraccion } from '../calculo/fraccion.js';
import { exigirSinTrabajoPosible, precioDelDiaSinTrabajo, type PresenteSinLabor } from './sin-trabajo.js';
import { DIA_ENTERO } from './partes-del-dia.js';

const persona = (cambios: Partial<PresenteSinLabor> = {}): PresenteSinLabor => ({
  nombre: 'Ana López',
  situacion: 'presente',
  parte: DIA_ENTERO,
  tipoDePago: 'destajo',
  conLabores: false,
  enDescanso: false,
  yaMarcado: false,
  ...cambios,
});

describe('no se le dio trabajo', () => {
  it('solo quien cobra por tarea, vino el día entero y no tiene labores', () => {
    expect(() => exigirSinTrabajoPosible(persona())).not.toThrow();
    for (const cambio of [
      { tipoDePago: 'jornal' as const },
      { situacion: 'ausente' },
      { conLabores: true },
      { parte: DIA_ENTERO / 2 },
      { enDescanso: true },
      { yaMarcado: true },
    ]) {
      expect(() => exigirSinTrabajoPosible(persona(cambio))).toThrow();
    }
  });

  it('paga el mínimo del día en la proporción de la jornada, hacia arriba', () => {
    expect(precioDelDiaSinTrabajo(11921, fraccion(1))).toBe('119.21');
    expect(precioDelDiaSinTrabajo(11921, fraccion(1, 2))).toBe('59.61');
  });
});
