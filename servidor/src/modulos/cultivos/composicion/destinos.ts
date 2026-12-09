import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { DestinoDto, SolicitudDeDestino } from '../aplicacion/dto/destino.dto.js';
import { columnasDeDestinos } from '../http/destinos.columnas.js';
import { esquemaDestino } from '../http/destinos.esquemas-http.js';
import { siembraDeCatalogos } from './semillas.js';
import { ActualizarDestino } from '../aplicacion/casos-uso/destinos/actualizar-destino.js';
import { CrearDestino } from '../aplicacion/casos-uso/destinos/crear-destino.js';
import { EliminarDestino } from '../aplicacion/casos-uso/destinos/eliminar-destino.js';
import { ListarDestinos } from '../aplicacion/casos-uso/destinos/listar-destinos.js';
import { ObtenerDestino } from '../aplicacion/casos-uso/destinos/obtener-destino.js';
import { DestinosControlador } from '../http/destinos.controlador.js';
import { rutasDestinos } from '../http/destinos.rutas.js';
import { ConsultasDestinosDrizzle } from '../infraestructura/persistencia/consultas-destinos.drizzle.js';
import { RepositorioDestinosDrizzle } from '../infraestructura/persistencia/repositorio-destinos.drizzle.js';

const dependenciasDeDestinos = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioDestinosDrizzle(),
  consultas: new ConsultasDestinosDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeDestinos>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarDestinos(dependencias, siembraDeCatalogos()),
  obtener: new ObtenerDestino(dependencias),
  crear: new CrearDestino(dependencias),
  actualizar: new ActualizarDestino(dependencias),
  eliminar: new EliminarDestino(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeDestinos(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<DestinoDto, SolicitudDeDestino>({
    nombre: 'Destinos',
    columnas: columnasDeDestinos(),
    validar: validadorDeZod(esquemaDestino),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los destinos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeDestinos() {
  const dependencias = dependenciasDeDestinos();
  const casos = casosDeUso(dependencias);
  return rutasDestinos(new DestinosControlador(casos), intercambioDeDestinos(casos, dependencias));
}
