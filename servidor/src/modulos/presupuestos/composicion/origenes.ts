import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ConsultarOrigenes } from '../aplicacion/casos-uso/origenes/consultar-origenes.js';
import { GuardarOrigenes } from '../aplicacion/casos-uso/origenes/guardar-origenes.js';
import { ListarOrigenesDisponibles } from '../aplicacion/casos-uso/origenes/listar-origenes-disponibles.js';
import { OrigenesControlador } from '../http/origenes.controlador.js';
import { rutasOrigenes } from '../http/origenes.rutas.js';
import { CatalogoDeOrigenesDrizzle } from '../infraestructura/persistencia/catalogo-de-origenes.drizzle.js';
import { RepositorioOrigenesDrizzle } from '../infraestructura/persistencia/repositorio-origenes.drizzle.js';
import { RepositorioPresupuestosDrizzle } from '../infraestructura/persistencia/repositorio-presupuestos.drizzle.js';
import { RepositorioRubrosDrizzle } from '../infraestructura/persistencia/repositorio-rubros.drizzle.js';

/** Raíz de composición de los orígenes de los rubros. */
export function rutasDeOrigenes() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo,
    auditoria,
    rubros: new RepositorioRubrosDrizzle(),
    origenes: new RepositorioOrigenesDrizzle(),
    catalogo: new CatalogoDeOrigenesDrizzle(),
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
    presupuestos: new RepositorioPresupuestosDrizzle(),
  };
  return rutasOrigenes(
    new OrigenesControlador({
      consultar: new ConsultarOrigenes(dependencias),
      disponibles: new ListarOrigenesDisponibles(dependencias),
      guardar: new GuardarOrigenes(dependencias),
    }),
  );
}
