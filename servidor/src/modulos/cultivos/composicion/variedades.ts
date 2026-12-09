import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ActualizarVariedad } from '../aplicacion/casos-uso/variedades/actualizar-variedad.js';
import { CrearVariedad } from '../aplicacion/casos-uso/variedades/crear-variedad.js';
import { EliminarVariedad } from '../aplicacion/casos-uso/variedades/eliminar-variedad.js';
import { ListarVariedades } from '../aplicacion/casos-uso/variedades/listar-variedades.js';
import { VariedadesControlador } from '../http/variedades.controlador.js';
import { rutasVariedades } from '../http/variedades.rutas.js';
import { ConsultasVariedadesDrizzle } from '../infraestructura/persistencia/consultas-variedades.drizzle.js';
import { RepositorioVariedadesDrizzle } from '../infraestructura/persistencia/repositorio-variedades.drizzle.js';

/** Raíz de composición de las variedades: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeVariedades() {
  const dependencias = {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    auditoria: dependenciasCompartidas().auditoria,
    repositorio: new RepositorioVariedadesDrizzle(),
    consultas: new ConsultasVariedadesDrizzle(),
  };
  return rutasVariedades(
    new VariedadesControlador({
      listar: new ListarVariedades(dependencias),
      crear: new CrearVariedad(dependencias),
      actualizar: new ActualizarVariedad(dependencias),
      eliminar: new EliminarVariedad(dependencias),
    }),
  );
}
