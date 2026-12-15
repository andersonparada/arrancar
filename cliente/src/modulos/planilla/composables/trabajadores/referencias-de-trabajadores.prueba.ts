import { describe, expect, it } from 'vitest';
import { grupoSugerido, gruposParaLaLocalidad, textoDeVecindad } from './referencias-de-trabajadores';

const grupo = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  activo: true,
  periodicidad: 'quincenal',
  localidadId: null as string | null,
  ...extra,
});

describe('referencias de trabajadores', () => {
  it('propone el grupo cuando solo uno encaja con la periodicidad', () => {
    const grupos = [grupo('a'), grupo('b', { periodicidad: 'semanal' })];
    expect(grupoSugerido(grupos, { periodicidad: 'quincenal', localidadId: null })).toBe('a');
  });

  it('no propone nada si hay varios o ninguno', () => {
    expect(grupoSugerido([grupo('a'), grupo('b')], { periodicidad: 'quincenal', localidadId: null })).toBeNull();
    expect(grupoSugerido([grupo('a')], { periodicidad: 'mensual', localidadId: null })).toBeNull();
  });

  it('no propone grupos inactivos ni de otra localidad', () => {
    const grupos = [grupo('a', { activo: false }), grupo('b', { localidadId: 'L2' })];
    expect(grupoSugerido(grupos, { periodicidad: 'quincenal', localidadId: 'L1' })).toBeNull();
  });

  it('los grupos de una localidad incluyen los generales y los propios', () => {
    const grupos = [grupo('a'), grupo('b', { localidadId: 'L1' }), grupo('c', { localidadId: 'L2' })];
    expect(gruposParaLaLocalidad(grupos, 'L1').map((g) => g.id)).toEqual(['a', 'b']);
    expect(gruposParaLaLocalidad(grupos, null)).toHaveLength(3);
  });

  it('la vecindad se escribe municipio y departamento', () => {
    expect(textoDeVecindad('Zacapa', 'Zacapa')).toBe('Zacapa, Zacapa');
  });
});
