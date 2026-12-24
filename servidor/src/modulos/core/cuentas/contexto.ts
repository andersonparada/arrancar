import type { FastifyPluginAsync } from 'fastify';
import { NombramientoEnElAlta } from '../autorizacion/infraestructura/persistencia/nombramiento-en-el-alta.drizzle.js';
import { insertarRol } from '../autorizacion/infraestructura/persistencia/escritura-de-roles.js';
import { bd, type Transaccion } from '../base-datos/conexion.js';
import { ejecutorActual } from '../compartido/infraestructura/ejecutor-actual.js';
import { UnidadDeTrabajoPostgres } from '../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { configuracion } from '../configuracion/contexto.js';
import { cifradorDeContrasenas, usuariosEn, usuariosSinTransaccion } from '../identidad/contexto.js';
import { ActivarModulo } from './aplicacion/casos-uso/activar-modulo.js';
import { CambiarCuenta } from './aplicacion/casos-uso/cambiar-cuenta.js';
import { DarDeAltaCuenta } from './aplicacion/casos-uso/dar-de-alta-cuenta.js';
import { DesactivarModulo } from './aplicacion/casos-uso/desactivar-modulo.js';
import { ConsultarEstadoDeAlta } from './aplicacion/casos-uso/consultar-estado-de-alta.js';
import { ListarCuentas } from './aplicacion/casos-uso/listar-cuentas.js';
import { ListarModulos } from './aplicacion/casos-uso/listar-modulos.js';
import type { PiezasDeAlta } from './aplicacion/puertos/transaccion-de-alta.js';
import { CuentasControlador } from './http/cuentas.controlador.js';
import { EstadoDeAltaControlador } from './http/estado-de-alta.controlador.js';
import { rutasDeEstadoDeAlta } from './http/estado-de-alta.rutas.js';
import { rutasCuentas } from './http/cuentas.rutas.js';
import { CatalogoDeModulosEnRegistro } from './infraestructura/catalogo-de-modulos-en-registro.js';
import { CatalogoDeAltaEnRegistro } from './infraestructura/catalogo-de-alta-en-registro.js';
import { ValoresDeInstalacionEnConfiguracion } from './infraestructura/valores-de-instalacion-para-alta.js';
import { LecturasDeAltaDrizzle } from './infraestructura/persistencia/lecturas-de-alta.drizzle.js';
import type { RegistroDeFallosDeAlta } from './aplicacion/puertos/lecturas-de-alta.js';
import { RegistroDeFallosDeAltaEnPino } from './infraestructura/registro-de-fallos-de-alta-en-pino.js';
import { ConsultasCuentasDrizzle } from './infraestructura/persistencia/consultas-cuentas.drizzle.js';
import { EmpresaInicialDrizzle } from './infraestructura/persistencia/empresa-inicial.drizzle.js';
import { RepositorioCuentasDrizzle } from './infraestructura/persistencia/repositorio-cuentas.drizzle.js';
import { TransaccionDeModulosPostgres } from './infraestructura/persistencia/transaccion-de-modulos-postgres.js';
import { UsuariosRecuperablesDrizzle } from './infraestructura/persistencia/usuarios-recuperables.drizzle.js';
import { TransaccionDeAltaPostgres } from './infraestructura/persistencia/transaccion-de-alta-postgres.js';

const catalogo = new CatalogoDeModulosEnRegistro();

/** Cuentas, autorización e identidad escriben en la misma transacción del alta. */
function piezasDeAltaEn(tx: Transaccion): PiezasDeAlta {
  const usuarios = usuariosEn(tx);
  return {
    cuentas: new RepositorioCuentasDrizzle(() => tx),
    empresa: new EmpresaInicialDrizzle(tx),
    roles: { agregar: (rol) => insertarRol(tx, rol) },
    usuarios: usuarios.repositorio,
    asignador: usuarios.asignador,
    duenos: new NombramientoEnElAlta(tx),
    recuperables: new UsuariosRecuperablesDrizzle(tx),
  };
}

/** También la usa la semilla para crear la cuenta de demostración. */
export const darDeAltaCuenta = new DarDeAltaCuenta({
  catalogo,
  usuariosExistentes: usuariosSinTransaccion,
  cifrador: cifradorDeContrasenas,
  transaccion: new TransaccionDeAltaPostgres(bd, piezasDeAltaEn),
});

/** La guía de soporte «Alta de un cliente»: lee entre cuentas, así que todo pasa por la unidad de trabajo de soporte. */
function componerEstadoDeAlta(fallos: RegistroDeFallosDeAlta) {
  // Sobre la transacción de soporte en curso (S-13, punto 2): nada de `bd` suelto, que ocuparía otra conexión.
  const repositorio = new RepositorioCuentasDrizzle(() => ejecutorActual(bd));
  return rutasDeEstadoDeAlta(
    new EstadoDeAltaControlador(
      new ConsultarEstadoDeAlta({
        unidadDeTrabajo: new UnidadDeTrabajoPostgres(bd),
        repositorio,
        modulos: catalogo,
        alta: new CatalogoDeAltaEnRegistro(),
        lecturas: new LecturasDeAltaDrizzle(),
        instalacion: new ValoresDeInstalacionEnConfiguracion(configuracion.lector),
        fallos,
      }),
    ),
  );
}

/** Raíz de composición del contexto de cuentas (panel de plataforma de soporte). */
export function componerCuentas(): FastifyPluginAsync {
  const repositorio = new RepositorioCuentasDrizzle(() => bd);
  const listarModulos = new ListarModulos({ repositorio, catalogo });
  const controlador = new CuentasControlador({
    listar: new ListarCuentas({ consultas: new ConsultasCuentasDrizzle(bd) }),
    darDeAlta: darDeAltaCuenta,
    cambiar: new CambiarCuenta({ repositorio }),
    listarModulos,
    activarModulo: new ActivarModulo({ repositorio, catalogo, listarModulos }),
    desactivarModulo: new DesactivarModulo({
      repositorio,
      catalogo,
      listarModulos,
      transaccion: new TransaccionDeModulosPostgres(bd),
    }),
  });
  const rutas = rutasCuentas(controlador);
  return async (app) => {
    const rutasDeAlta = componerEstadoDeAlta(new RegistroDeFallosDeAltaEnPino(app.log));
    await app.register(rutas);
    await app.register(rutasDeAlta);
  };
}
