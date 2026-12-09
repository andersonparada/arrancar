import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { VariedadConCultivoDto } from '../aplicacion/dto/variedad.dto.js';
import type { DependenciasDeVariedades } from '../aplicacion/casos-uso/variedades/dependencias-de-variedades.js';
import { ListarTodasLasVariedades } from '../aplicacion/casos-uso/variedades/listar-todas-las-variedades.js';
import { columnasDeVariedades } from '../http/variedades.columnas.js';
import { esquemaVariedadConCultivo, type VariedadConCultivoSolicitada } from '../http/variedades.esquemas-http.js';
import { ConsultasCultivosDrizzle } from '../infraestructura/persistencia/consultas-cultivos.drizzle.js';
import { ActualizarVariedad } from '../aplicacion/casos-uso/variedades/actualizar-variedad.js';
import { CrearVariedad } from '../aplicacion/casos-uso/variedades/crear-variedad.js';
import { EliminarVariedad } from '../aplicacion/casos-uso/variedades/eliminar-variedad.js';
import { ListarVariedades } from '../aplicacion/casos-uso/variedades/listar-variedades.js';
import { VariedadesControlador } from '../http/variedades.controlador.js';
import { rutasVariedades } from '../http/variedades.rutas.js';
import { ConsultasVariedadesDrizzle } from '../infraestructura/persistencia/consultas-variedades.drizzle.js';
import { RepositorioVariedadesDrizzle } from '../infraestructura/persistencia/repositorio-variedades.drizzle.js';

/** Excel de variedades de todos los cultivos; cada fila pasa por las mismas reglas que el formulario. */
function intercambioDeVariedades(dependencias: DependenciasDeVariedades) {
  const listarTodas = new ListarTodasLasVariedades(dependencias);
  const crear = new CrearVariedad(dependencias);
  return crearIntercambio<VariedadConCultivoDto, VariedadConCultivoSolicitada>({
    nombre: 'Variedades',
    columnas: columnasDeVariedades(opcionesDe(new ConsultasCultivosDrizzle(), 'nombre')),
    validar: validadorDeZod(esquemaVariedadConCultivo),
    listar: (operador) => listarTodas.ejecutar(operador),
    crear: (operador, { cultivoId, ...solicitud }) => crear.ejecutar(operador, { cultivoId, solicitud }),
  });
}

/** Raíz de composición de las variedades: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeVariedades() {
  const dependencias = {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    auditoria: dependenciasCompartidas().auditoria,
    repositorio: new RepositorioVariedadesDrizzle(),
    consultas: new ConsultasVariedadesDrizzle(),
  };
  const casos = {
    listar: new ListarVariedades(dependencias),
    crear: new CrearVariedad(dependencias),
    actualizar: new ActualizarVariedad(dependencias),
    eliminar: new EliminarVariedad(dependencias),
  };
  return rutasVariedades(new VariedadesControlador(casos), intercambioDeVariedades(dependencias));
}
