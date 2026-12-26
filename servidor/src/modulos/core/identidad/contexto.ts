import { esDuenoVigente } from '../autorizacion/infraestructura/persistencia/duenos-de-empresas.drizzle.js';
import type { FastifyPluginAsync } from 'fastify';
import { configuracion as ajustesDelServidor } from '../../../configuracion.js';
import { permisosDeUsuario } from '../autorizacion/contexto.js';
import { bd, type Ejecutor } from '../base-datos/conexion.js';
import { registrarEntradaDeSoporte } from '../bitacora/contexto.js';
import { AltaDeLaCuentaDrizzle } from '../cuentas/infraestructura/persistencia/alta-de-la-cuenta.drizzle.js';
import type { DependenciasCompartidas } from '../compartido/aplicacion/dependencias-compartidas.js';
import { usarValidadorDeSesion } from '../compartido/http/guardias.js';
import { configuracion } from '../configuracion/contexto.js';
import { AsignadorDeEmpresas } from './aplicacion/asignador-de-empresas.js';
import { AsignadorDeNombreDeUsuario } from './aplicacion/asignador-de-nombre-de-usuario.js';
import { ContrasenaAjena } from './aplicacion/contrasena-ajena.js';
import { FinDelAlta } from './aplicacion/fin-del-alta.js';
import { RestablecimientoDeContrasena } from './aplicacion/restablecimiento-de-contrasena.js';
import { ActualizarUsuario } from './aplicacion/casos-uso/actualizar-usuario.js';
import { AsignadorDePermisos } from './aplicacion/asignador-de-permisos.js';
import { AsignarPermisosAUsuario } from './aplicacion/casos-uso/asignar-permisos-a-usuario.js';
import { CambiarContrasena } from './aplicacion/casos-uso/cambiar-contrasena.js';
import { CambiarEmpresaActiva } from './aplicacion/casos-uso/cambiar-empresa-activa.js';
import { CerrarSesion } from './aplicacion/casos-uso/cerrar-sesion.js';
import { ConsultarAltaParaSoporte } from './aplicacion/casos-uso/consultar-alta-para-soporte.js';
import { CrearUsuario } from './aplicacion/casos-uso/crear-usuario.js';
import { IniciarSesion } from './aplicacion/casos-uso/iniciar-sesion.js';
import { frenoDeInicioDeSesion } from './infraestructura/freno-de-inicio-de-sesion-en-memoria.js';
import { LimpiarSesionesVencidas } from './aplicacion/casos-uso/limpiar-sesiones-vencidas.js';
import { ListarUsuarios } from './aplicacion/casos-uso/listar-usuarios.js';
import { ObtenerPermisosDeUsuario } from './aplicacion/casos-uso/obtener-permisos-de-usuario.js';
import { ObtenerResumenDeSesion } from './aplicacion/casos-uso/obtener-resumen-de-sesion.js';
import { SugerirNombreDeUsuario } from './aplicacion/casos-uso/sugerir-nombre-de-usuario.js';
import { VerificarCredencial } from './aplicacion/casos-uso/verificar-credencial.js';
import { ValidarSesion } from './aplicacion/casos-uso/validar-sesion.js';
import { ResolverOperadorDeUsuario } from './aplicacion/casos-uso/resolver-operador-de-usuario.js';
import { ResolutorDeAcceso } from './aplicacion/resolutor-de-acceso.js';
import { VigenciaDeSesion } from './dominio/vigencia-de-sesion.js';
import { SesionControlador } from './http/sesion.controlador.js';
import { rutasSesion } from './http/sesion.rutas.js';
import { UsuariosControlador } from './http/usuarios.controlador.js';
import { rutasUsuarios } from './http/usuarios.rutas.js';
import { CatalogoDeModulosEnRegistro } from './infraestructura/catalogo-de-modulos-en-registro.js';
import { CatalogoDePermisosAsignablesEnRegistro } from './infraestructura/catalogo-de-permisos-asignables-en-registro.js';
import { CorreoDeContrasenaEnBandeja } from './infraestructura/correo-de-contrasena.js';
import { AvisosDeLaCuentaDrizzle } from './infraestructura/persistencia/avisos-de-la-cuenta.drizzle.js';
import { PersonasDeLaCuentaDrizzle } from './infraestructura/persistencia/personas-de-la-cuenta.drizzle.js';
import { AvisoALaCuenta } from './aplicacion/aviso-a-la-cuenta.js';
import { EntenderAviso } from './aplicacion/casos-uso/entender-aviso.js';
import { ListarAvisosDeLaCuenta } from './aplicacion/casos-uso/listar-avisos-de-la-cuenta.js';
import { AvisosControlador } from './http/avisos.controlador.js';
import { rutasAvisos } from './http/avisos.rutas.js';
import { cifradorDeContrasenas } from './infraestructura/cifrador-argon2.js';
import { AsignacionesDeUsuarioDrizzle } from './infraestructura/persistencia/asignaciones-de-usuario.drizzle.js';
import { AccesosAEmpresasDrizzle } from './infraestructura/persistencia/accesos-a-empresas.drizzle.js';
import { ConsultasUsuariosDrizzle } from './infraestructura/persistencia/consultas-usuarios.drizzle.js';
import { EmpresasDeLaSesionDrizzle } from './infraestructura/persistencia/empresas-de-la-sesion.drizzle.js';
import { RepositorioSesionesDrizzle } from './infraestructura/persistencia/repositorio-sesiones.drizzle.js';
import { RepositorioUsuariosDrizzle } from './infraestructura/persistencia/repositorio-usuarios.drizzle.js';
import { LimiteDeIntentosEnMemoria } from './infraestructura/limite-de-intentos-en-memoria.js';
import { TokensAleatorios } from './infraestructura/tokens-aleatorios.js';
import { ValoresDeSesionEnRegistro } from './infraestructura/valores-de-sesion-en-registro.js';

export { cifradorDeContrasenas };

const sesiones = new RepositorioSesionesDrizzle(bd);

/** Para la semilla, que trabaja fuera de una unidad de trabajo. */
export const usuariosSinTransaccion = new RepositorioUsuariosDrizzle(() => bd);

/** Las piezas de usuarios dentro de una transacción ajena (la del alta de cuentas). */
export function usuariosEn(tx: Ejecutor) {
  const repositorio = new RepositorioUsuariosDrizzle(() => tx);
  return { repositorio, asignador: new AsignadorDeNombreDeUsuario({ usuarios: repositorio }) };
}

/** Con qué roles, módulos y permisos trabaja un usuario en una empresa (el mismo cálculo de la sesión). */
export const resolutorDeAccesoDeUsuarios = new ResolutorDeAcceso({
  empresas: new EmpresasDeLaSesionDrizzle(bd),
  modulos: new CatalogoDeModulosEnRegistro(),
  permisosDeUsuario,
});

/** El operador de un usuario en una empresa, para quien actúa sin petición (suscriptores de eventos). */
export const operadorDeUsuario = new ResolverOperadorDeUsuario({
  usuarios: usuariosSinTransaccion,
  resolutor: resolutorDeAccesoDeUsuarios,
});

/**
 * A-13: verifica la contraseña de una segunda persona sin abrir sesión. Cinco fallos por usuario y clave (la caja) en
 * diez minutos lo bloquean hasta que el más viejo salga de la ventana; además, 20 fallos por hora por usuario (en todas
 * las cajas) y 20 por hora por solicitante.
 */
export const verificadorDeCredencial = new VerificarCredencial({
  usuarios: usuariosSinTransaccion,
  cifrador: cifradorDeContrasenas,
  limite: new LimiteDeIntentosEnMemoria({ maximo: 5, ventanaEnSegundos: 600 }),
  limiteGlobal: new LimiteDeIntentosEnMemoria({ maximo: 20, ventanaEnSegundos: 3600 }),
});

/** El servidor la ejecuta cada hora. */
export const limpiarSesionesVencidas = new LimpiarSesionesVencidas({ sesiones });

function cambioDeContrasena(
  repositorio: RepositorioUsuariosDrizzle,
  { unidadDeTrabajo, auditoria, bandeja }: DependenciasCompartidas,
): CambiarContrasena {
  const piezas = { unidadDeTrabajo, repositorio, auditoria, cifrador: cifradorDeContrasenas };
  const propietarios = new AltaDeLaCuentaDrizzle();
  const correo = new CorreoDeContrasenaEnBandeja({ bandeja, unidadDeTrabajo });
  const aviso = new AvisoALaCuenta({ correo, avisos: new AvisosDeLaCuentaDrizzle(), repositorio });
  return new CambiarContrasena({
    ...piezas,
    sesiones,
    propietarios,
    empresas: new EmpresasDeLaSesionDrizzle(bd),
    ajena: new ContrasenaAjena({ unidadDeTrabajo, duenos: { esDuenoVigente }, propietarios }),
    finDelAlta: new FinDelAlta({ unidadDeTrabajo, repositorio, auditoria, propietarios, aviso }),
    restablecimiento: new RestablecimientoDeContrasena({ unidadDeTrabajo, auditoria, aviso }),
  });
}

/** Lo que cambia usuarios: soporte solo lo hace durante el alta de la cuenta (SOP-1c). */
function cambiosDeUsuarios(repositorio: RepositorioUsuariosDrizzle, compartidas: DependenciasCompartidas) {
  const { unidadDeTrabajo, auditoria } = compartidas;
  const alta = new AltaDeLaCuentaDrizzle();
  const asignador = new AsignadorDeNombreDeUsuario({ usuarios: repositorio });
  const empresas = new AsignadorDeEmpresas({ accesos: new AccesosAEmpresasDrizzle(), auditoria });
  const asignaciones = new AsignacionesDeUsuarioDrizzle();
  const catalogo = new CatalogoDePermisosAsignablesEnRegistro();
  const permisos = new AsignadorDePermisos({ asignaciones, catalogo, auditoria });
  const comunes = { unidadDeTrabajo, repositorio, auditoria, alta };
  return {
    crear: new CrearUsuario({ ...comunes, empresas, permisos, asignador, cifrador: cifradorDeContrasenas }),
    actualizar: new ActualizarUsuario({ ...comunes, empresas, sesiones }),
    asignarPermisos: new AsignarPermisosAUsuario({ unidadDeTrabajo, repositorio, asignador: permisos, alta }),
    cambiarContrasena: cambioDeContrasena(repositorio, compartidas),
  };
}

/** Lo que la pantalla ofrece a soporte, con la misma regla que aplica el restablecimiento. */
function altaParaSoporte(
  repositorio: RepositorioUsuariosDrizzle,
  { unidadDeTrabajo }: DependenciasCompartidas,
): ConsultarAltaParaSoporte {
  const propietarios = new AltaDeLaCuentaDrizzle();
  const ajena = new ContrasenaAjena({ unidadDeTrabajo, duenos: { esDuenoVigente }, propietarios });
  const empresas = new EmpresasDeLaSesionDrizzle(bd);
  return new ConsultarAltaParaSoporte({ unidadDeTrabajo, repositorio, propietarios, ajena, empresas });
}

function controladorDeUsuarios(compartidas: DependenciasCompartidas): UsuariosControlador {
  const { unidadDeTrabajo } = compartidas;
  const repositorio = new RepositorioUsuariosDrizzle();
  const asignador = new AsignadorDeNombreDeUsuario({ usuarios: repositorio });
  return new UsuariosControlador({
    ...cambiosDeUsuarios(repositorio, compartidas),
    altaParaSoporte: altaParaSoporte(repositorio, compartidas),
    listar: new ListarUsuarios({ unidadDeTrabajo, consultas: new ConsultasUsuariosDrizzle() }),
    sugerirNombre: new SugerirNombreDeUsuario({ unidadDeTrabajo, asignador }),
    obtenerPermisos: new ObtenerPermisosDeUsuario({
      unidadDeTrabajo,
      repositorio,
      asignaciones: new AsignacionesDeUsuarioDrizzle(),
      catalogo: new CatalogoDePermisosAsignablesEnRegistro(),
      empresas: new EmpresasDeLaSesionDrizzle(bd),
      modulos: new CatalogoDeModulosEnRegistro(),
    }),
  });
}

function piezasDeSesion() {
  const empresas = new EmpresasDeLaSesionDrizzle(bd);
  return {
    tokens: new TokensAleatorios(),
    vigencia: new VigenciaDeSesion(ajustesDelServidor.DURACION_SESION_DIAS),
    empresas,
    resolutor: new ResolutorDeAcceso({ empresas, modulos: new CatalogoDeModulosEnRegistro(), permisosDeUsuario }),
    bitacora: { registrarEntrada: registrarEntradaDeSoporte.ejecutar.bind(registrarEntradaDeSoporte) },
  };
}

/** Arma la sesión y entrega a las guardias el validador de tokens. */
function controladorDeSesion({ unidadDeTrabajo }: DependenciasCompartidas): SesionControlador {
  const { tokens, vigencia, empresas, resolutor, bitacora } = piezasDeSesion();
  const cambiarEmpresa = new CambiarEmpresaActiva({ sesiones, empresas, resolutor, bitacora });
  const validar = new ValidarSesion({ sesiones, tokens, vigencia, resolutor });
  usarValidadorDeSesion({ validar: (token) => validar.ejecutar(token) });
  return new SesionControlador({
    iniciar: new IniciarSesion({
      usuarios: usuariosSinTransaccion,
      cifrador: cifradorDeContrasenas,
      sesiones,
      tokens,
      vigencia,
      freno: frenoDeInicioDeSesion(),
    }),
    cerrar: new CerrarSesion({ sesiones, tokens }),
    obtenerResumen: new ObtenerResumenDeSesion({
      empresas,
      configuracion: configuracion.lector,
      valoresDeModulos: new ValoresDeSesionEnRegistro(unidadDeTrabajo),
      cambiarEmpresa,
    }),
    cambiarEmpresa,
  });
}

function controladorDeAvisos({ unidadDeTrabajo }: DependenciasCompartidas): AvisosControlador {
  const avisos = new AvisosDeLaCuentaDrizzle();
  const personas = new PersonasDeLaCuentaDrizzle(unidadDeTrabajo);
  return new AvisosControlador({
    listar: new ListarAvisosDeLaCuenta({ unidadDeTrabajo, avisos, personas }),
    entender: new EntenderAviso({ unidadDeTrabajo, avisos }),
  });
}

/** Raíz de composición del contexto de identidad: usuarios de la cuenta y sesiones. */
export function componerIdentidad(compartidas: DependenciasCompartidas): FastifyPluginAsync {
  const usuarios = rutasUsuarios(controladorDeUsuarios(compartidas));
  const sesion = rutasSesion(controladorDeSesion(compartidas));
  const avisos = rutasAvisos(controladorDeAvisos(compartidas));
  return async (app) => {
    await app.register(avisos);
    await app.register(sesion);
    await app.register(usuarios);
  };
}
