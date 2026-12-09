import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { CultivoDto, SolicitudDeCultivo } from '../aplicacion/dto/cultivo.dto.js';
import { columnasDeCultivos } from '../http/cultivos.columnas.js';
import { esquemaCultivo } from '../http/cultivos.esquemas-http.js';
import { siembraDeCatalogos } from './semillas.js';
import { ActualizarCultivo } from '../aplicacion/casos-uso/cultivos/actualizar-cultivo.js';
import { CrearCultivo } from '../aplicacion/casos-uso/cultivos/crear-cultivo.js';
import { EliminarCultivo } from '../aplicacion/casos-uso/cultivos/eliminar-cultivo.js';
import { ListarCultivos } from '../aplicacion/casos-uso/cultivos/listar-cultivos.js';
import { ObtenerCultivo } from '../aplicacion/casos-uso/cultivos/obtener-cultivo.js';
import { CultivosControlador } from '../http/cultivos.controlador.js';
import { rutasCultivos } from '../http/cultivos.rutas.js';
import { ConsultasCultivosDrizzle } from '../infraestructura/persistencia/consultas-cultivos.drizzle.js';
import { RepositorioCultivosDrizzle } from '../infraestructura/persistencia/repositorio-cultivos.drizzle.js';

const dependenciasDeCultivos = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioCultivosDrizzle(),
  consultas: new ConsultasCultivosDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeCultivos>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarCultivos(dependencias, siembraDeCatalogos()),
  obtener: new ObtenerCultivo(dependencias),
  crear: new CrearCultivo(dependencias),
  actualizar: new ActualizarCultivo(dependencias),
  eliminar: new EliminarCultivo(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeCultivos(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<CultivoDto, SolicitudDeCultivo>({
    nombre: 'Cultivos',
    columnas: columnasDeCultivos(),
    validar: validadorDeZod(esquemaCultivo),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los cultivos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeCultivos() {
  const dependencias = dependenciasDeCultivos();
  const casos = casosDeUso(dependencias);
  return rutasCultivos(new CultivosControlador(casos), intercambioDeCultivos(casos, dependencias));
}
