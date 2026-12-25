import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { ListarVentas } from './listar-ventas.js';

describe('listar las ventas', () => {
  it('pasa el filtro y la página a la lectura y devuelve lo que encuentra', async () => {
    const pedidos: unknown[] = [];
    const pagina = { filas: [], total: 0 };
    const caso = new ListarVentas({
      guardia: guardiaDePrueba(),
      lista: {
        listar: async (...argumentos) => {
          pedidos.push(argumentos);
          return pagina;
        },
      },
    });

    const filtro = { numero: 'CV' };
    const paginacion = { pagina: 2, limite: 10 };

    await expect(caso.ejecutar(operadorDePrueba(), { filtro, paginacion })).resolves.toBe(pagina);
    expect(pedidos).toEqual([[filtro, paginacion]]);
  });
});
