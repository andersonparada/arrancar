import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { cifradorDeContrasenas, usuariosSinTransaccion } from './contexto.js';
import { NombreDeUsuario } from './dominio/nombre-de-usuario.js';
import { Usuario } from './dominio/usuario.js';
import { RepositorioUsuariosDrizzle } from './infraestructura/persistencia/repositorio-usuarios.drizzle.js';

export interface Superacceso {
  usuario: string;
  contrasena: string;
  urlDelPropietario: string;
}

/**
 * El superacceso solo lo crea el dueño de la base de datos: un disparador impide que `arrancar_app` cree o
 * promueva a nadie con `es_superacceso`. Por eso se agrega con `urlDelPropietario`.
 */
async function agregarComoPropietario(soporte: Usuario, urlDelPropietario: string): Promise<void> {
  const propietario = new pg.Pool({ connectionString: urlDelPropietario, max: 1 });
  try {
    const bdPropietario = drizzle(propietario, { casing: 'snake_case' });
    await new RepositorioUsuariosDrizzle(() => bdPropietario).agregar(soporte);
  } finally {
    await propietario.end();
  }
}

/** Crea el usuario de soporte si no existe. @returns `false` si ya estaba. */
export async function sembrarSuperacceso({ usuario, contrasena, urlDelPropietario }: Superacceso): Promise<boolean> {
  const nombreDeUsuario = NombreDeUsuario.crear(usuario);
  if (await usuariosSinTransaccion.buscarPorNombre(nombreDeUsuario)) return false;
  const soporte = Usuario.registrarSoporte({
    nombreDeUsuario,
    nombres: 'Soporte',
    apellidos: 'Arrancar',
    correo: null,
    hashContrasena: await cifradorDeContrasenas.cifrar(contrasena),
  });
  await agregarComoPropietario(soporte, urlDelPropietario);
  return true;
}
