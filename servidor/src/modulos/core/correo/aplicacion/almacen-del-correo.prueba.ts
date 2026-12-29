import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CifradorAesGcm } from '../../secretos/infraestructura/cifrador-aes-gcm.js';
import { AlmacenDelCorreo } from './almacen-del-correo.js';
import { CONTEXTO_DE_LA_CONTRASENA } from './contexto-de-la-contrasena.js';
import type { ServidorDeCorreoRepositorio } from './puertos/servidor-de-correo-repositorio.js';

const llave = () => randomBytes(32).toString('base64');
const anterior = llave();
const secreto = new CifradorAesGcm({ actual: anterior }).cifrar('secreta', CONTEXTO_DE_LA_CONTRASENA);
const repositorio = {
  obtener: async () => ({ contrasena: secreto }),
  recifrar: async () => true,
} as unknown as ServidorDeCorreoRepositorio;

describe('AlmacenDelCorreo', () => {
  const almacen = new AlmacenDelCorreo(repositorio);

  it('recifra con la llave nueva lo cifrado con la anterior', async () => {
    const cifrador = new CifradorAesGcm({ actual: llave(), anterior });

    await expect(almacen.recifrar(cifrador)).resolves.toEqual({ recifrados: 1, faltan: 0 });
  });

  it('cuenta como pendiente lo que ninguna llave abre', async () => {
    await expect(almacen.recifrar(new CifradorAesGcm({ actual: llave() }))).resolves.toEqual({
      recifrados: 0,
      faltan: 1,
    });
  });
});
