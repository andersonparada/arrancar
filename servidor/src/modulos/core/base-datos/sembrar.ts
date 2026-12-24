/**
 * Datos iniciales. Crea el usuario de soporte (superacceso) con las variables
 * SUPERACCESO_*. Con `--demo` crea además una cuenta de ejemplo para desarrollo.
 * Se puede ejecutar varias veces: no duplica lo que ya existe.
 */
import { configuracion } from '../../../configuracion.js';
import { definicionesModulos } from '../../indice.js';
import { establecerRegistroModulos } from '../modulos-sistema/registro-global.js';
import { RegistroModulos } from '../modulos-sistema/registro-modulos.js';
import { usuariosSinTransaccion } from '../identidad/contexto.js';
import { sembrarSuperacceso } from '../identidad/sembrar-superacceso.js';
import { NombreDeUsuario } from '../identidad/dominio/nombre-de-usuario.js';
import { darDeAltaCuenta } from '../cuentas/contexto.js';
import { grupoConexiones } from './conexion.js';

const USUARIO_DEMO = 'demo';
const CONTRASENA_DEMO = 'demo-arrancar';

async function sembrarSoporte(): Promise<void> {
  const { SUPERACCESO_USUARIO: usuario, SUPERACCESO_CONTRASENA: contrasena } = configuracion;
  if (!usuario || !contrasena) {
    console.log('Sin SUPERACCESO_USUARIO/SUPERACCESO_CONTRASENA: no se crea usuario de soporte.');
    return;
  }
  const urlDelPropietario = configuracion.DATABASE_URL_PROPIETARIO;
  if (!urlDelPropietario)
    throw new Error('Falta DATABASE_URL_PROPIETARIO: el usuario de soporte lo crea el dueño de la base.');
  const creado = await sembrarSuperacceso({ usuario, contrasena, urlDelPropietario });
  console.log(creado ? `Usuario de soporte creado: ${usuario}` : `Usuario de soporte "${usuario}" ya existe.`);
}

/** Sin usuario de soporte configurado, la demo queda sin dueño nombrado. */
async function idDeSoporte(): Promise<string | null> {
  const usuario = configuracion.SUPERACCESO_USUARIO;
  if (!usuario) return null;
  const soporte = await usuariosSinTransaccion.buscarPorNombre(NombreDeUsuario.crear(usuario));
  return soporte?.id.valor ?? null;
}

async function sembrarDemo(): Promise<void> {
  if (await usuariosSinTransaccion.buscarPorNombre(NombreDeUsuario.crear(USUARIO_DEMO))) {
    console.log('La cuenta demo ya existe.');
    return;
  }
  const solicitud = {
    propietarioEsElDueno: true,
    motivoDeDueno: 'Cuenta de demostración.',
    nombreCuenta: 'Familia Demo',
    empresa: { nombre: 'Empresa Demo', nit: null },
    propietario: {
      nombres: 'Dueño',
      apellidos: 'Demo',
      usuario: USUARIO_DEMO,
      correo: null,
      contrasena: CONTRASENA_DEMO,
    },
    modulos: [],
  };
  await darDeAltaCuenta.ejecutar(solicitud, await idDeSoporte());
  console.log(`Cuenta demo creada: ${USUARIO_DEMO} / ${CONTRASENA_DEMO}`);
}

establecerRegistroModulos(new RegistroModulos(definicionesModulos));
try {
  await sembrarSoporte();
  if (process.argv.includes('--demo')) await sembrarDemo();
} finally {
  await grupoConexiones.end();
}
