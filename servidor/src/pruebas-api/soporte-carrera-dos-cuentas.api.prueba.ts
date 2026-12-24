/**
 * SOP-1d: quien es propietario de dos cuentas cambia su contraseña mientras otro escribe en la segunda. Ninguno de los
 * dos órdenes se interbloquea.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi, Respuesta } from './soporte/cliente-api.js';
import {
  cambiarLaPropia,
  conCandado,
  esperarBloqueadas,
  estadoDeLaContrasena,
  rolConAccesoTotal,
  usuarioNuevo,
} from './soporte/carrera-del-alta.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { NUEVA, PROPIA, darDeAlta, esperarError, estrenar, terminadaEn, type Alta } from './soporte/fin-del-alta.js';
import { soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();

interface DosCuentas {
  segunda: Alta;
  propietario: ClienteApi;
  crearEnLaSegunda: () => Promise<Respuesta>;
}

/** El propietario estrena la primera cuenta y soporte le abre la segunda, que queda con el alta abierta. */
async function conDosCuentas(nombre: string, usuario: string): Promise<DosCuentas> {
  await darDeAlta(entorno, `${nombre} primera`, usuario);
  const propietario = await estrenar(entorno, usuario);
  const segunda = await darDeAlta(entorno, `${nombre} segunda`, usuario);
  const soporte = await soporteEn(entorno, segunda.empresaId);
  const nuevo = usuarioNuevo(segunda, nombre, await rolConAccesoTotal(segunda));
  return { segunda, propietario, crearEnLaSegunda: () => soporte.post('/api/usuarios', nuevo) };
}

describe('la escritura en la segunda cuenta va primero', () => {
  let cuentas: DosCuentas;
  let creacion: Respuesta;
  let cambio: Respuesta;

  beforeAll(async () => {
    cuentas = await conDosCuentas('Primero', 'duenadoble');
    // La escritura ya tomó la cuenta y se detiene al dar el rol.
    await conCandado('lock table core.usuario_roles in exclusive mode', async (soltar) => {
      const escritura = cuentas.crearEnLaSegunda();
      await esperarBloqueadas(1);
      const delPropietario = cambiarLaPropia(cuentas.propietario, NUEVA, PROPIA);
      await esperarBloqueadas(2);
      await soltar();
      [creacion, cambio] = await Promise.all([escritura, delPropietario]);
    });
  });

  it('las dos terminan bien', () => {
    expect(creacion.estado, JSON.stringify(creacion.cuerpo)).toBe(201);
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
  });

  it('y el fin del alta de la segunda alcanza al usuario recién creado', async () => {
    expect(await terminadaEn(cuentas.segunda.cuentaId)).not.toBeNull();
    expect((await estadoDeLaContrasena(creacion.cuerpo.id)).debe_cambiar_contrasena).toBe(true);
  });
});

describe('el cambio del propietario va primero', () => {
  let creacion: Respuesta;
  let cambio: Respuesta;

  beforeAll(async () => {
    const cuentas = await conDosCuentas('Segundo', 'duenapareja');
    // El aviso se registra con las dos cuentas ya tomadas.
    await conCandado('lock table core.avisos_de_la_cuenta in exclusive mode', async (soltar) => {
      const delPropietario = cambiarLaPropia(cuentas.propietario, NUEVA, PROPIA);
      await esperarBloqueadas(1);
      const escritura = cuentas.crearEnLaSegunda();
      await esperarBloqueadas(2);
      await soltar();
      [cambio, creacion] = await Promise.all([delPropietario, escritura]);
    });
  });

  it('el cambio termina y la escritura, que esperó, ya encuentra el alta terminada', () => {
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
    esperarError(creacion, 403, 'soporte_solo_recupera_al_propietario');
  });
});
