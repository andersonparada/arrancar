import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';

export const CONTRASENA_DE_PRUEBA = 'contrasena-de-prueba';

export interface CuentaDePrueba {
  cuentaId: string;
  empresaId: string;
  usuario: string;
  /** Navegador del propietario, con la sesión iniciada y la empresa activa. */
  propietario: ClienteApi;
}

interface DatosCuenta {
  nombre: string;
  usuario: string;
  modulos?: string[];
  /** Enciende la función «caja» de Ventas y cobros (nace apagada): las pruebas de cajas y turnos la necesitan. */
  conCaja?: boolean;
}

interface DatosUsuario {
  nombres: string;
  apellidos: string;
  permisos: string[];
}

/** Enciende la caja de una empresa (sin pasar por la pantalla de funciones, que pide segunda persona al apagarla). */
export async function encenderLaCaja(empresaId: string): Promise<void> {
  await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set caja = true where empresa_id = $1', [
    empresaId,
  ]);
}

/**
 * Quita el cambio obligatorio de la contraseña que puso otra persona, sin terminar el alta: así las pruebas usan al
 * usuario y soporte sigue preparando la cuenta. El recorrido real está en `soporte-tras-el-alta.api.prueba.ts` y en
 * `usuarios-contrasena-temporal.api.prueba.ts`.
 */
export async function darPorSuyaLaContrasena(usuario: string): Promise<void> {
  await comoPropietario('update core.usuarios set debe_cambiar_contrasena = false where usuario = lower($1)', [
    usuario,
  ]);
  // A quien ya era usuario se le pide al entrar a la cuenta nueva: también se le quita, sin terminar el alta.
  await comoPropietario(
    `update core.cuentas set propietario_ya_existia = false
      where propietario_del_alta_id = (select id from core.usuarios where usuario = $1)`,
    [usuario],
  );
}

/** Da de alta una cuenta desde soporte e inicia sesión con su propietario. */
export async function darDeAltaCuenta(entorno: EntornoApi, datos: DatosCuenta): Promise<CuentaDePrueba> {
  const alta = await entorno.soporte.post('/api/plataforma/cuentas', {
    nombreCuenta: datos.nombre,
    empresa: { nombre: `Rancho de ${datos.nombre}` },
    propietario: {
      nombres: 'Dueño',
      apellidos: datos.nombre,
      usuario: datos.usuario,
      contrasena: CONTRASENA_DE_PRUEBA,
    },
    modulos: datos.modulos ?? [],
    propietarioEsElDueno: false,
  });
  expect(alta.estado).toBe(201);
  if (datos.conCaja) await encenderLaCaja(alta.cuerpo.empresa.id);
  await darPorSuyaLaContrasena(datos.usuario);

  const propietario = entorno.nuevoCliente();
  await propietario.iniciarSesion(datos.usuario, CONTRASENA_DE_PRUEBA);
  await propietario.get('/api/sesion');
  return { cuentaId: alta.cuerpo.cuenta.id, empresaId: alta.cuerpo.empresa.id, usuario: datos.usuario, propietario };
}

/**
 * Crea en la cuenta un rol con los permisos indicados y un usuario con ese rol;
 * devuelve su navegador con la sesión iniciada.
 */
export async function crearUsuarioConPermisos(
  entorno: EntornoApi,
  cuenta: CuentaDePrueba,
  datos: DatosUsuario,
): Promise<ClienteApi> {
  const rol = await cuenta.propietario.post('/api/roles', {
    nombre: `Rol de ${datos.nombres}`,
    permisos: datos.permisos,
  });
  expect(rol.estado).toBe(201);

  const creado = await cuenta.propietario.post('/api/usuarios', {
    nombres: datos.nombres,
    apellidos: datos.apellidos,
    contrasena: CONTRASENA_DE_PRUEBA,
    empresaIds: [cuenta.empresaId],
    rolIds: [rol.cuerpo.id],
  });
  expect(creado.estado).toBe(201);
  await darPorSuyaLaContrasena(creado.cuerpo.usuario);

  const usuario = entorno.nuevoCliente();
  await usuario.iniciarSesion(creado.cuerpo.usuario, CONTRASENA_DE_PRUEBA);
  await usuario.get('/api/sesion');
  return usuario;
}
