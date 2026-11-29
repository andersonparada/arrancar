import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ActualizarAutorizacionDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/actualizar-autorizacion-del-libro.js';
import { CrearAutorizacionDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/crear-autorizacion-del-libro.js';
import { EliminarAutorizacionDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/eliminar-autorizacion-del-libro.js';
import { ListarAutorizacionesDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/listar-autorizaciones-del-libro.js';
import { ObtenerAutorizacionDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/obtener-autorizacion-del-libro.js';
import { AutorizacionesDelLibroControlador } from '../http/autorizaciones-del-libro.controlador.js';
import { rutasAutorizacionesDelLibro } from '../http/autorizaciones-del-libro.rutas.js';
import { ConsultasAutorizacionesDelLibroDrizzle } from '../infraestructura/persistencia/consultas-autorizaciones-del-libro.drizzle.js';
import { RepositorioAutorizacionesDelLibroDrizzle } from '../infraestructura/persistencia/repositorio-autorizaciones-del-libro.drizzle.js';

const dependenciasDeAutorizacionesDelLibro = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioAutorizacionesDelLibroDrizzle(),
  consultas: new ConsultasAutorizacionesDelLibroDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeAutorizacionesDelLibro>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarAutorizacionesDelLibro(dependencias),
  obtener: new ObtenerAutorizacionDelLibro(dependencias),
  crear: new CrearAutorizacionDelLibro(dependencias),
  actualizar: new ActualizarAutorizacionDelLibro(dependencias),
  eliminar: new EliminarAutorizacionDelLibro(dependencias),
});

/** Raíz de composición de las autorizaciones del libro: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeAutorizacionesDelLibro() {
  const dependencias = dependenciasDeAutorizacionesDelLibro();
  const casos = casosDeUso(dependencias);
  return rutasAutorizacionesDelLibro(new AutorizacionesDelLibroControlador(casos));
}
