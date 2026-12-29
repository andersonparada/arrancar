import { describe, expect, it } from 'vitest';
import { notasDelBalance } from './notas-del-balance.js';

const seccion = (clave: string, nombre: string, importeCentavos: number) => ({
  clave,
  nombre: clave,
  filas: [{ clave: nombre, nombre, importeCentavos }],
  totalCentavos: importeCentavos,
});

describe('notasDelBalance (QA-21)', () => {
  it('señala el rubro de activo o de pasivo en negativo, no el patrimonio', () => {
    const notas = notasDelBalance({
      secciones: [seccion('activo_corriente', 'Otros activos', -500_000), seccion('patrimonio', 'Capital', -100)],
    });
    expect(notas).toHaveLength(1);
    expect(notas[0]).toContain('«Otros activos»');
  });

  it('sin saldos al revés no dice nada', () => {
    expect(notasDelBalance({ secciones: [seccion('activo_corriente', 'Efectivo', 100)] })).toEqual([]);
  });
});
