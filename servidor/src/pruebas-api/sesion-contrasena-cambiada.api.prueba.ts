/**
 * SOP-1d: el inicio de sesión que comprobó la contraseña vieja no abre sesión si el cambio se confirma antes de que la
 * guarde. El cambio se detiene sin confirmar desde otra conexión: la lectura del hash ve el viejo.
 */
import { describe, expect, it } from 'vitest';
import { conCandado, esperarBloqueadas } from './soporte/carrera-del-alta.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { PROPIA, darDeAlta, esperarError, estrenar } from './soporte/fin-del-alta.js';

const entorno = usarEntornoApi();

const sesionesDe = async (usuarioId: string) =>
  (
    await comoPropietario<{ n: number }>('select count(*)::int as n from core.sesiones where usuario_id = $1', [
      usuarioId,
    ])
  )[0]!.n;

describe('una contraseña que cambia mientras se inicia sesión con la vieja', () => {
  it('no deja una sesión viva', async () => {
    const { propietarioId } = await darDeAlta(entorno, 'Sesion', 'duenasesion');
    await estrenar(entorno, 'duenasesion');
    const antes = await sesionesDe(propietarioId);
    const cambioSinConfirmar = `update core.usuarios set hash_contrasena = 'otro' where id = '${propietarioId}'`;

    const inicio = await conCandado(cambioSinConfirmar, async (soltar) => {
      const credenciales = { usuario: 'duenasesion', contrasena: PROPIA };
      const pendiente = entorno.nuevoCliente().post('/api/autenticacion/iniciar-sesion', credenciales);
      await esperarBloqueadas(1);
      await soltar();
      return pendiente;
    });

    esperarError(inicio, 401, 'no_autenticado');
    expect(await sesionesDe(propietarioId)).toBe(antes);
  });
});
