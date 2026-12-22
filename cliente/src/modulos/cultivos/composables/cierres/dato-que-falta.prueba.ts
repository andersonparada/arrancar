import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { datoQueFalta } from './dato-que-falta';

const error = (codigo: string, detalles: unknown) => new ErrorApi(422, { codigo, mensaje: 'x', detalles });

describe('el dato que la ventana de cerrar debe pedir', () => {
  it('el valor de la renta sale del contrato que dice el error', () => {
    const detalles = { contratoId: 'k1', numero: 3, articuloNombre: 'Maíz', unidad: 'quintal' };
    expect(datoQueFalta(error('renta_sin_valor_para_ajustar', detalles))).toEqual({
      ...{ tipo: 'valorDeRenta', contratoId: 'k1', numero: 3 },
      ...{ producto: 'Maíz', unidad: 'quintal' },
    });
  });

  it('el precio en finca sale del artículo que dice el error', () => {
    const detalles = { articuloId: 'a1', nombre: 'Papaya', unidad: 'Ciento' };
    expect(datoQueFalta(error('precio_de_referencia_faltante_al_cerrar', detalles))).toEqual({
      ...{ tipo: 'precio', articuloId: 'a1', producto: 'Papaya', unidad: 'Ciento' },
    });
    const sinUnidad = datoQueFalta(error('precio_de_referencia_faltante_al_cerrar', { articuloId: 'a1' }));
    expect(sinUnidad).toMatchObject({ unidad: null });
  });

  it('otros errores, o detalles sin identificador, no piden nada', () => {
    expect(datoQueFalta(error('precio_de_referencia_sin_permiso', { nombre: 'x' }))).toBeNull();
    expect(datoQueFalta(error('renta_sin_valor_para_ajustar', null))).toBeNull();
    expect(datoQueFalta(new Error('red'))).toBeNull();
  });
});
