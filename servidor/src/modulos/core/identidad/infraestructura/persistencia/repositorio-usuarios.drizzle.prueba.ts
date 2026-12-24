import { describe, expect, it } from 'vitest';
import type { Ejecutor } from '../../../base-datos/conexion.js';
import { NombreDeUsuario } from '../../dominio/nombre-de-usuario.js';
import { Usuario } from '../../dominio/usuario.js';
import { RepositorioUsuariosDrizzle } from './repositorio-usuarios.drizzle.js';

const usuario = Usuario.registrar({
  nombreDeUsuario: NombreDeUsuario.crear('persona'),
  nombres: 'Persona',
  apellidos: 'Uno',
  correo: null,
  hashContrasena: 'hash',
});

async function columnasEscritas(escribir: (repositorio: RepositorioUsuariosDrizzle) => Promise<void>) {
  let columnas: string[] = [];
  const ejecutor = {
    update: () => ({
      set: (cambios: object) => {
        columnas = Object.keys(cambios).sort();
        return { where: async () => undefined };
      },
    }),
  } as unknown as Ejecutor;
  await escribir(new RepositorioUsuariosDrizzle(() => ejecutor));
  return columnas;
}

describe('lo que escribe cada cambio de un usuario', () => {
  it('editar sus datos no toca la contraseña ni su marca', async () => {
    const columnas = await columnasEscritas((repositorio) => repositorio.actualizar(usuario));

    expect(columnas).toEqual(['activo', 'apellidos', 'correo', 'nombres']);
  });

  it('cambiar la contraseña no toca sus datos', async () => {
    const columnas = await columnasEscritas((repositorio) => repositorio.actualizarContrasena(usuario));

    expect(columnas).toEqual(['debeCambiarContrasena', 'hashContrasena', 'sinContrasena']);
  });
});
