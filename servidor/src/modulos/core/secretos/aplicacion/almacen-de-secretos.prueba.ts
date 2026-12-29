import { describe, expect, it } from 'vitest';
import { RegistroDeSecretos, type AlmacenDeSecretos } from './almacen-de-secretos.js';
import type { CifradorDeSecretos } from './puertos/cifrador-de-secretos.js';

const cifrador = {} as CifradorDeSecretos;

const almacen = (nombre: string, recifrados: number, faltan: number): AlmacenDeSecretos => ({
  nombre,
  recifrar: async () => ({ recifrados, faltan }),
});

describe('RegistroDeSecretos', () => {
  it('suma lo de todos y no registra dos veces el mismo', async () => {
    const registro = new RegistroDeSecretos();
    registro.registrar(almacen('a', 1, 0));
    registro.registrar(almacen('b', 2, 3));
    registro.registrar(almacen('a', 9, 9));

    await expect(registro.recifrarTodo(cifrador)).resolves.toEqual({
      recifrados: 3,
      faltan: 3,
      almacenesConFalla: [],
    });
  });

  it('un almacén que falla queda nombrado y los demás siguen', async () => {
    const registro = new RegistroDeSecretos();
    registro.registrar({ nombre: 'roto', recifrar: () => Promise.reject(new Error('sin base')) });
    registro.registrar(almacen('b', 1, 0));

    await expect(registro.recifrarTodo(cifrador)).resolves.toEqual({
      recifrados: 1,
      faltan: 0,
      almacenesConFalla: ['roto'],
    });
  });
});
