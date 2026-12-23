import { describe, expect, it } from 'vitest';
import { pintar } from '@/modulos/core/componentes/ayuda.soporte';
import CamposDeEspecie from './CamposDeEspecie.vue';

const referencias = { articulos: [], unidades: [], articuloActual: null, unidadActual: null };

/** El campo del texto de la unidad, con Inventarios apagado. */
async function campoDeUnidad(unidadDeEspecieId: string | null): Promise<string> {
  const modelValue = {
    ...{ formaDeRenta: 'especie_cantidad', unidadDeEspecieId, unidadDeEspecie: 'Quintal' },
    ...{ articuloId: null, cantidadPorPeriodo: '10', porcentajeDeCosecha: '', producto: 'Maíz' },
  };
  const html = await pintar(CamposDeEspecie, { errores: {}, referencias, modelValue });
  return /<input[^>]*value="Quintal"[^>]*>/.exec(html)?.[0] ?? '';
}

describe('la unidad de la renta que se paga con cosecha', () => {
  it('con una unidad de Inventarios que no se puede elegir queda de solo lectura', async () => {
    expect(await campoDeUnidad('u1')).toContain('readonly');
  });

  it('sin unidad de Inventarios se escribe', async () => {
    const campo = await campoDeUnidad(null);

    expect(campo).not.toBe('');
    expect(campo).not.toContain('readonly');
  });
});
