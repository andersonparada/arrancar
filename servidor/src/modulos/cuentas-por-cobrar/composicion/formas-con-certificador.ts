import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ActualizarFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/actualizar-forma-con-certificador.js';
import { EliminarFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/eliminar-forma-con-certificador.js';
import { CambiarEstadoDeFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/cambiar-estado-de-forma-con-certificador.js';
import { CrearFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/crear-forma-con-certificador.js';
import { ListarFormasConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/listar-formas-con-certificador.js';
import { rutasFormasConCertificador } from '../http/formas-con-certificador.rutas.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { FormasConCertificadorDrizzle } from '../infraestructura/persistencia/formas-con-certificador.drizzle.js';
import { ReferenciasDeFormaDrizzle } from '../infraestructura/persistencia/referencias-de-forma.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

export function rutasDeFormasConCertificador() {
  const dependencias = {
    guardia: guardiaDeFunciones(),
    auditoria: dependenciasCompartidas().auditoria,
    repositorio: new FormasConCertificadorDrizzle(),
    modulos: new ModulosDeLaCertificacionEnRegistro(),
    referencias: new ReferenciasDeFormaDrizzle(),
  };
  return rutasFormasConCertificador({
    listar: new ListarFormasConCertificador(dependencias),
    crear: new CrearFormaConCertificador(dependencias),
    cambiarEstado: new CambiarEstadoDeFormaConCertificador(dependencias),
    actualizar: new ActualizarFormaConCertificador(dependencias),
    eliminar: new EliminarFormaConCertificador(dependencias),
  });
}
