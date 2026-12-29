import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { CambiarEstadoDeReceta } from '../aplicacion/casos-uso/recetas/cambiar-estado-de-receta.js';
import { ListarRecetas, ObtenerReceta } from '../aplicacion/casos-uso/recetas/consultar-recetas.js';
import { CrearReceta } from '../aplicacion/casos-uso/recetas/crear-receta.js';
import type { DependenciasDeRecetas } from '../aplicacion/casos-uso/recetas/dependencias-de-recetas.js';
import { EliminarReceta } from '../aplicacion/casos-uso/recetas/eliminar-receta.js';
import { GuardarBorrador } from '../aplicacion/casos-uso/recetas/guardar-borrador.js';
import { PublicarVersion } from '../aplicacion/casos-uso/recetas/publicar-version.js';
import { RecetasControlador } from '../http/recetas.controlador.js';
import { rutasRecetas } from '../http/recetas.rutas.js';
import { InventarioEnMediador } from '../infraestructura/inventario-en-mediador.js';
import { ConsultasDeRecetasDrizzle } from '../infraestructura/persistencia/consultas-de-recetas.drizzle.js';
import { RepositorioDeRecetasDrizzle } from '../infraestructura/persistencia/repositorio-de-recetas.drizzle.js';
import { VentasEnRegistro } from '../infraestructura/ventas-en-registro.js';

function dependenciasDeRecetas(): DependenciasDeRecetas {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    repositorio: new RepositorioDeRecetasDrizzle(),
    consultas: new ConsultasDeRecetasDrizzle(),
    inventario: new InventarioEnMediador(),
    ventas: new VentasEnRegistro(),
  };
}

/** Raíz de composición de las recetas. */
export function rutasDeRecetas() {
  const dependencias = dependenciasDeRecetas();
  return rutasRecetas(
    new RecetasControlador({
      listar: new ListarRecetas(dependencias),
      obtener: new ObtenerReceta(dependencias),
      crear: new CrearReceta(dependencias),
      guardarBorrador: new GuardarBorrador(dependencias),
      publicar: new PublicarVersion(dependencias),
      cambiarEstado: new CambiarEstadoDeReceta(dependencias),
      eliminar: new EliminarReceta(dependencias),
    }),
  );
}
