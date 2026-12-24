import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { exigirPermisosDeSaldoInicial, exigirQuienCargaSaldoInicial } from './filas-del-saldo-inicial.js';

const conTodo = { tiene: async () => true };

describe('quién carga el saldo inicial de un ciclo', () => {
  it('soporte no lo escribe aunque tenga los permisos por un rol en la cuenta', async () => {
    const soporte = { ...operadorDePrueba(), esSuperacceso: true };

    await expect(exigirQuienCargaSaldoInicial(conTodo, soporte)).rejects.toMatchObject({
      codigo: 'superacceso_no_opera',
    });
    await expect(exigirPermisosDeSaldoInicial(conTodo, soporte)).resolves.toBeUndefined();
  });

  it('un usuario de la empresa con los permisos sí', async () => {
    const usuario = { ...operadorDePrueba(), esSuperacceso: false };

    await expect(exigirQuienCargaSaldoInicial(conTodo, usuario)).resolves.toBeUndefined();
  });
});
