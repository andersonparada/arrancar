import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { InstalacionDto, SolicitudDeInstalacion } from '../aplicacion/dto/instalacion.dto.js';
import { columnasDeInstalaciones } from '../http/instalaciones.columnas.js';
import { esquemaInstalacion } from '../http/instalaciones.esquemas-http.js';
import { ActualizarInstalacion } from '../aplicacion/casos-uso/instalaciones/actualizar-instalacion.js';
import { CrearInstalacion } from '../aplicacion/casos-uso/instalaciones/crear-instalacion.js';
import { EliminarInstalacion } from '../aplicacion/casos-uso/instalaciones/eliminar-instalacion.js';
import { ListarInstalaciones } from '../aplicacion/casos-uso/instalaciones/listar-instalaciones.js';
import { ObtenerInstalacion } from '../aplicacion/casos-uso/instalaciones/obtener-instalacion.js';
import { InstalacionesControlador } from '../http/instalaciones.controlador.js';
import { rutasInstalaciones } from '../http/instalaciones.rutas.js';
import { ConsultasInstalacionesDrizzle } from '../infraestructura/persistencia/consultas-instalaciones.drizzle.js';
import { LocalidadesVisiblesDrizzle } from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { RepositorioInstalacionesDrizzle } from '../infraestructura/persistencia/repositorio-instalaciones.drizzle.js';

const dependenciasDeInstalaciones = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioInstalacionesDrizzle(),
  consultas: new ConsultasInstalacionesDrizzle(),
  localidades: new LocalidadesVisiblesDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeInstalaciones>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarInstalaciones(dependencias),
  obtener: new ObtenerInstalacion(dependencias),
  crear: new CrearInstalacion(dependencias),
  actualizar: new ActualizarInstalacion(dependencias),
  eliminar: new EliminarInstalacion(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeInstalaciones(casos: ReturnType<typeof casosDeUso>, { localidades }: Dependencias) {
  return crearIntercambio<InstalacionDto, SolicitudDeInstalacion>({
    nombre: 'Instalaciones',
    columnas: columnasDeInstalaciones(opcionesDe(localidades, 'nombre', 'codigo')),
    validar: validadorDeZod(esquemaInstalacion),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de las instalaciones: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeInstalaciones() {
  const dependencias = dependenciasDeInstalaciones();
  const casos = casosDeUso(dependencias);
  return rutasInstalaciones(new InstalacionesControlador(casos), intercambioDeInstalaciones(casos, dependencias));
}
