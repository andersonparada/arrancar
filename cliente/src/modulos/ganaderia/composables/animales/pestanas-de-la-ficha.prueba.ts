import { describe, expect, it } from 'vitest';
import { pestanasDeLaFicha } from './pestanas-de-la-ficha';

const clavesCon = (permisos: string[], animal: { sexo: 'hembra' | 'macho'; especie: 'bovino' | 'porcino' } | null) =>
  pestanasDeLaFicha({ puede: (permiso) => permisos.includes(permiso), animal }).map((pestana) => pestana.clave);

describe('pestañas de la ficha del animal', () => {
  it('siempre trae Datos y Línea de tiempo', () => {
    expect(clavesCon([], null)).toEqual(['datos', 'linea']);
  });

  it('cada pestaña pide el permiso de ver su tema', () => {
    expect(clavesCon(['ganaderia.pesajes.ver', 'ganaderia.sanidad.ver'], null)).toEqual([
      'datos',
      'linea',
      'pesos',
      'sanidad',
    ]);
  });

  it('Leche solo sale para una hembra de una especie que se ordeña, con permiso', () => {
    const hembra = { sexo: 'hembra', especie: 'bovino' } as const;
    expect(clavesCon(['ganaderia.leche.ver'], hembra)).toContain('leche');
    expect(clavesCon([], hembra)).not.toContain('leche');
    expect(clavesCon(['ganaderia.leche.ver'], { sexo: 'macho', especie: 'bovino' })).not.toContain('leche');
    expect(clavesCon(['ganaderia.leche.ver'], { sexo: 'hembra', especie: 'porcino' })).not.toContain('leche');
  });

  it('las cerdas también llevan su reproducción', () => {
    expect(clavesCon(['ganaderia.reproduccion.ver'], { sexo: 'hembra', especie: 'porcino' })).toContain('reproduccion');
  });

  it('Reproducción solo sale para una hembra, con permiso', () => {
    const hembra = { sexo: 'hembra', especie: 'bovino' } as const;
    expect(clavesCon(['ganaderia.reproduccion.ver'], hembra)).toContain('reproduccion');
    expect(clavesCon([], hembra)).not.toContain('reproduccion');
    expect(clavesCon(['ganaderia.reproduccion.ver'], { sexo: 'macho', especie: 'bovino' })).not.toContain(
      'reproduccion',
    );
  });
});
