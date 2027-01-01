import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import { ClienteHttpsSaliente } from '../../core/compartido/infraestructura/cliente-http-saliente.https.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { AvisosDeLaCuentaDrizzle } from '../../core/identidad/infraestructura/persistencia/avisos-de-la-cuenta.drizzle.js';
import { RepositorioUsuariosDrizzle } from '../../core/identidad/infraestructura/persistencia/repositorio-usuarios.drizzle.js';
import { cifradorDeSecretos as cifrador } from '../../core/secretos/contexto.js';
import { despertadorDelEnvio as despertador } from './despertador.js';
import { casosDeSolicitudes } from './solicitudes.js';
import { AlmacenDeCredenciales } from '../aplicacion/almacen-de-credenciales.js';
import { ActivarConexion } from '../aplicacion/casos-uso/conexiones/activar-conexion.js';
import {
  ConsultarCambioDeCertificador,
  ReemplazarConexion,
  VolverAlPortal,
  type DependenciasDeCambio,
} from '../aplicacion/casos-uso/conexiones/cambiar-de-certificador.js';
import { CerrarConexion } from '../aplicacion/casos-uso/conexiones/cerrar-conexion.js';
import type { DependenciasDeConexion } from '../aplicacion/casos-uso/conexiones/dependencias.js';
import { CrearConexion } from '../aplicacion/casos-uso/conexiones/crear-conexion.js';
import { EditarConexion } from '../aplicacion/casos-uso/conexiones/editar-conexion.js';
import { GuardarCredenciales } from '../aplicacion/casos-uso/conexiones/guardar-credenciales.js';
import { ListarCertificadores } from '../aplicacion/casos-uso/conexiones/listar-certificadores.js';
import { ListarConexiones } from '../aplicacion/casos-uso/conexiones/listar-conexiones.js';
import { ProbarConexion } from '../aplicacion/casos-uso/conexiones/probar-conexion.js';
import { ReanudarConexion } from '../aplicacion/casos-uso/conexiones/reanudar-conexion.js';
import { RetirarConexion } from '../aplicacion/casos-uso/conexiones/retirar-conexion.js';
import { ConexionesControlador } from '../http/conexiones.controlador.js';
import { FormasDeLasConexionesEnMediador } from '../infraestructura/formas-de-las-conexiones-en-mediador.js';
import { SolicitudesDeUnaConexionDrizzle } from '../infraestructura/persistencia/solicitudes-de-una-conexion.drizzle.js';
import { AvisoDeCredencialPorCorreo } from '../infraestructura/aviso-de-credencial.js';
import { CertificadoresDeLaInstalacion } from '../infraestructura/certificadores/certificadores-de-la-instalacion.js';
import { crearCertificadores } from '../infraestructura/certificadores/indice.js';
import { RepositorioDeConexionesDrizzle } from '../infraestructura/persistencia/repositorio-de-conexiones.drizzle.js';
import { RepositorioDelEmisorDrizzle } from '../infraestructura/persistencia/repositorio-del-emisor.drizzle.js';
import {
  ConfirmacionDeContrasenaPropia,
  EmpresasDeLaInstalacionDrizzle,
  NitDeLaEmpresaDrizzle,
  nombreDeLaEmpresaEnCurso,
} from '../infraestructura/servicios-de-conexion.js';

/** Lo anota en el registro de secretos para el recifrado al rotar la llave. */
export function almacenDeCredenciales({ unidadDeTrabajo }: DependenciasCompartidas): AlmacenDeCredenciales {
  const empresas = new EmpresasDeLaInstalacionDrizzle();
  return new AlmacenDeCredenciales({ empresas, unidadDeTrabajo, repositorio: new RepositorioDeConexionesDrizzle() });
}

const avisoDeCredencial = (compartidas: DependenciasCompartidas) =>
  new AvisoDeCredencialPorCorreo({
    bandeja: compartidas.bandeja,
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    avisos: new AvisosDeLaCuentaDrizzle(),
    usuarios: new RepositorioUsuariosDrizzle(),
    nombreDeLaEmpresa: nombreDeLaEmpresaEnCurso,
  });

/** Los casos de dejar un certificador. */
function casosDeCambio(dependencias: Omit<DependenciasDeCambio, 'formas' | 'solicitudes' | 'despertador'>) {
  const cambio = {
    ...dependencias,
    formas: new FormasDeLasConexionesEnMediador(),
    solicitudes: new SolicitudesDeUnaConexionDrizzle(),
    despertador,
  };
  return {
    cambio: new ConsultarCambioDeCertificador(cambio),
    reemplazar: new ReemplazarConexion(cambio),
    volverAlPortal: new VolverAlPortal(cambio),
  };
}

const listadoDeConexiones = (comunes: ConstructorParameters<typeof ListarConexiones>[0]) =>
  new ListarConexiones({
    ...comunes,
    formas: new FormasDeLasConexionesEnMediador(),
    solicitudes: new SolicitudesDeUnaConexionDrizzle(),
  });

const cierreDeConexion = (comunes: DependenciasDeConexion) =>
  new CerrarConexion({
    ...comunes,
    solicitudes: new SolicitudesDeUnaConexionDrizzle(),
    formas: new FormasDeLasConexionesEnMediador(),
  });

export function controladorDeConexiones(compartidas: DependenciasCompartidas): ConexionesControlador {
  const { unidadDeTrabajo, auditoria, reloj } = compartidas;
  const comunes = { unidadDeTrabajo, auditoria, repositorio: new RepositorioDeConexionesDrizzle() };
  const programados = crearCertificadores(new ClienteHttpsSaliente());
  const certificadores = new CertificadoresDeLaInstalacion(programados, configuracion.lector);
  const conCertificadores = { ...comunes, certificadores, nit: new NitDeLaEmpresaDrizzle() };
  const confirmacion = new ConfirmacionDeContrasenaPropia();
  const emisor = new RepositorioDelEmisorDrizzle();
  const aviso = avisoDeCredencial(compartidas);
  return new ConexionesControlador({
    ...casosDeCambio({ ...comunes, certificadores }),
    certificadores: new ListarCertificadores({ unidadDeTrabajo, certificadores, emisor }),
    listar: listadoDeConexiones(conCertificadores),
    crear: new CrearConexion({ ...conCertificadores, emisor }),
    editar: new EditarConexion(comunes),
    credenciales: new GuardarCredenciales({ ...conCertificadores, confirmacion, aviso, cifrador }),
    prueba: casosDeSolicitudes(compartidas).prueba,
    probar: new ProbarConexion({ ...conCertificadores, cifrador }),
    activar: new ActivarConexion({ ...conCertificadores, reloj }),
    retirar: new RetirarConexion(comunes),
    reanudar: new ReanudarConexion({ ...comunes, despertador }),
    cerrar: cierreDeConexion(comunes),
  });
}
