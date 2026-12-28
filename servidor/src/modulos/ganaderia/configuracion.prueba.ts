import { describe, expect, it } from 'vitest';
import { configuracionDeGanaderia } from './configuracion.js';

const definicion = (clave: string) => {
  const encontrada = configuracionDeGanaderia.find((variable) => variable.clave === clave);
  if (!encontrada) throw new Error(`No existe ${clave}`);
  return encontrada;
};

describe('la configuración de Ganadería', () => {
  it('todas las variables son de este módulo y solo de nivel empresa, cuenta o instalación', () => {
    for (const variable of configuracionDeGanaderia) {
      expect(variable.clave).toMatch(/^ganaderia\.[a-z_]+\.[a-z_]+$/);
      expect(variable.niveles.every((nivel) => ['empresa', 'cuenta', 'instalacion'].includes(nivel))).toBe(true);
    }
  });

  it('los indicadores y la tolerancia del cierre se pueden fijar para toda la cuenta (empresa, cuenta e instalación)', () => {
    const claves = [
      'ganaderia.indicadores.meses_extra_para_vientre',
      'ganaderia.indicadores.incluir_en_sociedad',
      'ganaderia.indicadores.dias_maximos_de_intervalo',
      'ganaderia.indicadores.dias_maximos_abiertos',
      'ganaderia.indicadores.dias_abiertos_alerta',
      'ganaderia.cierre.tolerancia_de_edad_meses',
    ];

    for (const clave of claves) expect(definicion(clave).niveles).toEqual(['empresa', 'cuenta', 'instalacion']);
  });

  it('el valor por omisión de cada variable cumple su propio esquema', () => {
    for (const variable of configuracionDeGanaderia)
      expect(variable.esquema.safeParse(variable.predeterminado).success, variable.clave).toBe(true);
  });

  it('en Guatemala el ganado se muestra por libra, la leche por litro y el control por vaca está apagado', () => {
    expect(definicion('ganaderia.unidades.peso_para_mostrar').predeterminado).toBe('lb');
    expect(definicion('ganaderia.unidades.leche_para_mostrar').predeterminado).toBe('litro');
    expect(definicion('ganaderia.leche.control_por_vaca').predeterminado).toBe(false);
  });

  it('las claves viejas por bovino y por mes de la primera propuesta no existen: son registros por especie', () => {
    const claves = configuracionDeGanaderia.map(({ clave }) => clave);

    expect(claves).not.toContain('ganaderia.reproduccion.dias_de_gestacion_bovino');
    expect(claves).not.toContain('ganaderia.categorias.meses_para_novilla');
    expect(claves).toContain('ganaderia.reproduccion.dias_de_gestacion');
    expect(claves).toContain('ganaderia.categorias.dias_de_destete');
  });

  it('los umbrales por especie salen del catálogo y aceptan un valor por especie', () => {
    const gestacion = definicion('ganaderia.reproduccion.dias_de_gestacion');

    expect(gestacion.predeterminado).toEqual({
      ...{ bovino: 283, bubalino: 310, ovino: 150, caprino: 150, equino: 340, asnal: 365, porcino: 114 },
    });
    expect(gestacion.esquema.safeParse({ bovino: 280 }).success).toBe(true);
    expect(gestacion.esquema.safeParse({ dragon: 280 }).success).toBe(false);
    expect(gestacion.esquema.safeParse({ bovino: -5 }).success).toBe(false);
    expect(definicion('ganaderia.categorias.meses_hembra_de_reemplazo').predeterminado).toEqual({
      bovino: 15,
      bubalino: 18,
    });
  });

  it('las especies habilitadas solo aceptan las que el sistema ya sabe manejar, y al menos una', () => {
    const habilitadas = definicion('ganaderia.especies.habilitadas');

    expect(habilitadas.predeterminado).toEqual(['bovino', 'bubalino']);
    expect(habilitadas.esquema.safeParse(['bovino']).success).toBe(true);
    expect(habilitadas.esquema.safeParse(['porcino', 'ave']).success).toBe(true);
    expect(habilitadas.esquema.safeParse(['dragon']).success).toBe(false);
    expect(habilitadas.esquema.safeParse([]).success).toBe(false);
    expect(habilitadas.publica).toBe(true);
  });
});
