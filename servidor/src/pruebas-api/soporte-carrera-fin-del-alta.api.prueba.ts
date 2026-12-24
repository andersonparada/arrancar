/**
 * SOP-1c: el usuario que soporte inventó escribe mientras el propietario termina el alta. Se detiene la transacción del
 * propietario con un candado puesto desde otra conexión y se lanzan las peticiones contra ella.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Respuesta } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { NUEVA, PROPIA, TEMPORAL, darDeAlta, entrar, esperarError, type Alta } from './soporte/fin-del-alta.js';
import {
  cambiarLaPropia,
  conCandado,
  esperarBloqueadas,
  estadoDeLaContrasena,
  inventar,
  rolConAccesoTotal,
  usuarioNuevo,
  type Inventado,
} from './soporte/carrera-del-alta.js';

const entorno = usarEntornoApi();

describe('lo que el inventado lanza cuando el propietario ya anuló y aún no confirma', () => {
  let alta: Alta;
  let uno: Inventado;
  let dos: Inventado;
  let cambio: Respuesta;
  let respuestas: Respuesta[];

  beforeAll(async () => {
    alta = await darDeAlta(entorno, 'Carrera', 'duenacarrera');
    uno = await inventar(entorno, alta, 'Primero');
    dos = await inventar(entorno, alta, 'Segundo');
    const rolId = await rolConAccesoTotal(alta);
    const propietario = await entrar(entorno, 'duenacarrera', TEMPORAL);

    // El aviso se registra después de anular: ahí se detiene la transacción del propietario.
    await conCandado('lock table core.avisos_de_la_cuenta in exclusive mode', async (soltar) => {
      const delPropietario = cambiarLaPropia(propietario, PROPIA, TEMPORAL);
      await esperarBloqueadas(1);
      const delInventado = [
        uno.cliente.patch(`/api/usuarios/${dos.id}`, { nombres: 'Otro' }),
        cambiarLaPropia(dos.cliente, NUEVA, PROPIA),
        uno.cliente.post('/api/usuarios', usuarioNuevo(alta, 'Tercero', rolId)),
      ];
      await esperarBloqueadas(4);
      await soltar();
      cambio = await delPropietario;
      respuestas = await Promise.all(delInventado);
    });
  });

  it('el propietario termina su cambio', () => {
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
  });

  it('ni la edición ni el usuario nuevo pasan, y el cambio propio tampoco', () => {
    const [edicion, propio, creacion] = respuestas as [Respuesta, Respuesta, Respuesta];
    esperarError(edicion, 403, 'debe_cambiar_la_contrasena');
    esperarError(creacion, 403, 'debe_cambiar_la_contrasena');
    esperarError(propio, 400, 'contrasena_actual_incorrecta');
  });

  it('ninguno queda con una contraseña vigente ni hay un usuario nuevo', async () => {
    expect((await estadoDeLaContrasena(uno.id)).debe_cambiar_contrasena).toBe(true);
    expect((await estadoDeLaContrasena(dos.id)).debe_cambiar_contrasena).toBe(true);
    for (const contrasena of [PROPIA, NUEVA]) {
      const ingreso = { usuario: dos.usuario, contrasena };
      expect((await entorno.nuevoCliente().post('/api/autenticacion/iniciar-sesion', ingreso)).estado).toBe(401);
    }
    const [fila] = await comoPropietario<{ n: number }>(
      `select count(*)::int as n from core.empresa_usuarios where empresa_id = $1`,
      [alta.empresaId],
    );
    expect(fila!.n).toBe(3);
  });
});
