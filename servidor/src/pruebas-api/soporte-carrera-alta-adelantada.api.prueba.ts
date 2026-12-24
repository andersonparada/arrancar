/**
 * SOP-1c: lo que el inventado alcanza a confirmar antes de que el propietario tome la cuenta, aunque el cambio de este
 * haya empezado antes. Archivo aparte por el límite de inicios de sesión.
 */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { PROPIA, TEMPORAL, darDeAlta, entrar, esperarError, ponerPorSoporte } from './soporte/fin-del-alta.js';
import {
  cambiarLaPropia,
  conCandado,
  esperarBloqueadas,
  estadoDeLaContrasena,
  inventar,
  rolConAccesoTotal,
  usuarioNuevo,
} from './soporte/carrera-del-alta.js';

const entorno = usarEntornoApi();

describe('el usuario que el inventado crea antes de que el propietario tome la cuenta', () => {
  it('queda anulado y soporte no lo puede recuperar, aunque el cambio del propietario empezó antes', async () => {
    const alta = await darDeAlta(entorno, 'Adelantada', 'duenaadelantada');
    const inventado = await inventar(entorno, alta, 'Adelantado');
    const rolId = await rolConAccesoTotal(alta);
    const propietario = await entrar(entorno, 'duenaadelantada', TEMPORAL);

    // Un candado compartido deja pasar al inventado y hace esperar al propietario, que ya abrió su transacción.
    const compartido = `select 1 from core.cuentas where id = '${alta.cuentaId}' for share`;
    const nuevoId = await conCandado(compartido, async (soltar) => {
      const delPropietario = cambiarLaPropia(propietario, PROPIA, TEMPORAL);
      await esperarBloqueadas(1);
      const creado = await inventado.cliente.post('/api/usuarios', usuarioNuevo(alta, 'Colado', rolId));
      expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
      await soltar();
      expect((await delPropietario).estado).toBe(204);
      return creado.cuerpo.id as string;
    });

    expect((await estadoDeLaContrasena(nuevoId)).debe_cambiar_contrasena).toBe(true);
    esperarError(await ponerPorSoporte(entorno, alta, nuevoId), 403, 'soporte_solo_recupera_al_propietario');
  });
});
