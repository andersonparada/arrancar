import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AgregarLaboresSugeridas } from '../aplicacion/casos-uso/tipos-de-labor/agregar-labores-sugeridas.js';
import { ListarLaboresSugeridas } from '../aplicacion/casos-uso/tipos-de-labor/listar-labores-sugeridas.js';
import { rutasLaboresSugeridas } from '../http/labores-sugeridas.rutas.js';
import { ConsultasRubrosDrizzle } from '../infraestructura/persistencia/consultas-rubros.drizzle.js';
import { ConsultasTiposDeLaborDrizzle } from '../infraestructura/persistencia/consultas-tipos-de-labor.drizzle.js';
import { RepositorioTiposDeLaborDrizzle } from '../infraestructura/persistencia/repositorio-tipos-de-labor.drizzle.js';
import { siembraDeCatalogos } from './semillas.js';

/** Raíz de composición de las listas de labores por cultivo. */
export function rutasDeLaboresSugeridas() {
  const dependencias = {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    repositorio: new RepositorioTiposDeLaborDrizzle(),
    consultas: new ConsultasTiposDeLaborDrizzle(),
    rubros: new ConsultasRubrosDrizzle(),
    siembra: siembraDeCatalogos(),
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
  };
  return rutasLaboresSugeridas({
    listar: new ListarLaboresSugeridas(dependencias),
    agregar: new AgregarLaboresSugeridas(dependencias),
  });
}
