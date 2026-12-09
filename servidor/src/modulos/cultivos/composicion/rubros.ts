import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { RubroDto, SolicitudDeRubro } from '../aplicacion/dto/rubro.dto.js';
import { columnasDeRubros } from '../http/rubros.columnas.js';
import { esquemaRubro } from '../http/rubros.esquemas-http.js';
import { siembraDeCatalogos } from './semillas.js';
import { ActualizarRubro } from '../aplicacion/casos-uso/rubros/actualizar-rubro.js';
import { CrearRubro } from '../aplicacion/casos-uso/rubros/crear-rubro.js';
import { EliminarRubro } from '../aplicacion/casos-uso/rubros/eliminar-rubro.js';
import { ListarRubros } from '../aplicacion/casos-uso/rubros/listar-rubros.js';
import { ObtenerRubro } from '../aplicacion/casos-uso/rubros/obtener-rubro.js';
import { RubrosControlador } from '../http/rubros.controlador.js';
import { rutasRubros } from '../http/rubros.rutas.js';
import { ConsultasRubrosDrizzle } from '../infraestructura/persistencia/consultas-rubros.drizzle.js';
import { RepositorioRubrosDrizzle } from '../infraestructura/persistencia/repositorio-rubros.drizzle.js';

const dependenciasDeRubros = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioRubrosDrizzle(),
  consultas: new ConsultasRubrosDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeRubros>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarRubros(dependencias, siembraDeCatalogos()),
  obtener: new ObtenerRubro(dependencias),
  crear: new CrearRubro(dependencias),
  actualizar: new ActualizarRubro(dependencias),
  eliminar: new EliminarRubro(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeRubros(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<RubroDto, SolicitudDeRubro>({
    nombre: 'Rubros',
    columnas: columnasDeRubros(),
    validar: validadorDeZod(esquemaRubro),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los rubros: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeRubros() {
  const dependencias = dependenciasDeRubros();
  const casos = casosDeUso(dependencias);
  return rutasRubros(new RubrosControlador(casos), intercambioDeRubros(casos, dependencias));
}
