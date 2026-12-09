import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { ConsultasRubrosDrizzle } from '../infraestructura/persistencia/consultas-rubros.drizzle.js';
import type { TipoDeLaborDto, SolicitudDeTipoDeLabor } from '../aplicacion/dto/tipo-de-labor.dto.js';
import { columnasDeTiposDeLabor } from '../http/tipos-de-labor.columnas.js';
import { esquemaTipoDeLabor } from '../http/tipos-de-labor.esquemas-http.js';
import { siembraDeCatalogos } from './semillas.js';
import { ActualizarTipoDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/actualizar-tipo-de-labor.js';
import { CrearTipoDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/crear-tipo-de-labor.js';
import { EliminarTipoDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/eliminar-tipo-de-labor.js';
import { ListarTiposDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/listar-tipos-de-labor.js';
import { ObtenerTipoDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/obtener-tipo-de-labor.js';
import { TiposDeLaborControlador } from '../http/tipos-de-labor.controlador.js';
import { rutasTiposDeLabor } from '../http/tipos-de-labor.rutas.js';
import { ConsultasTiposDeLaborDrizzle } from '../infraestructura/persistencia/consultas-tipos-de-labor.drizzle.js';
import { RepositorioTiposDeLaborDrizzle } from '../infraestructura/persistencia/repositorio-tipos-de-labor.drizzle.js';

const dependenciasDeTiposDeLabor = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioTiposDeLaborDrizzle(),
  consultas: new ConsultasTiposDeLaborDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeTiposDeLabor>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarTiposDeLabor(dependencias, siembraDeCatalogos()),
  obtener: new ObtenerTipoDeLabor(dependencias),
  crear: new CrearTipoDeLabor(dependencias),
  actualizar: new ActualizarTipoDeLabor(dependencias),
  eliminar: new EliminarTipoDeLabor(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeTiposDeLabor(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<TipoDeLaborDto, SolicitudDeTipoDeLabor>({
    nombre: 'Tipos de labor',
    columnas: columnasDeTiposDeLabor({ rubroId: opcionesDe(new ConsultasRubrosDrizzle(), 'nombre') }),
    validar: validadorDeZod(esquemaTipoDeLabor),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los tipos de labor: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeTiposDeLabor() {
  const dependencias = dependenciasDeTiposDeLabor();
  const casos = casosDeUso(dependencias);
  return rutasTiposDeLabor(new TiposDeLaborControlador(casos), intercambioDeTiposDeLabor(casos, dependencias));
}
