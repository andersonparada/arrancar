import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { ref } from 'vue';
import type { Conteo } from '../../servicios/conteos.api';

const contar = vi.hoisted(() => vi.fn());
vi.mock('../../servicios/conteos.api', () => ({ apiConteos: { contar } }));
vi.mock('../../servicios/articulos.api', () => ({ apiArticulos: {} }));

import { usarLecturaDeConteo } from './usar-lectura-de-conteo';

const conteo = { id: 'c1', lineas: [] } as unknown as Conteo;

describe('usarLecturaDeConteo con cantidad numérica', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    contar.mockReset();
  });

  it('no falla si el campo entrega un número y avisa cuando se parece al código', async () => {
    const lectura = usarLecturaDeConteo(ref(conteo));
    lectura.codigo.value = '12';
    lectura.leido.value = '12';
    (lectura.cantidad as { value: unknown }).value = 12;
    await lectura.guardar();
    expect(contar).not.toHaveBeenCalled();
    expect(lectura.errores.value.cantidad).toContain('se parece a un código');
  });

  it('con un número normal pasa el aviso y envía', async () => {
    contar.mockResolvedValue({
      linea: { articuloCodigo: 'ABC', articuloNombre: 'A', loteCodigo: null, contado: '5', unidadBaseNombre: 'U' },
    });
    const lectura = usarLecturaDeConteo(ref(conteo));
    lectura.codigo.value = 'ABC';
    lectura.leido.value = 'ABC';
    (lectura.cantidad as { value: unknown }).value = 5;
    await lectura.guardar();
    expect(contar).toHaveBeenCalledTimes(1);
  });
});
