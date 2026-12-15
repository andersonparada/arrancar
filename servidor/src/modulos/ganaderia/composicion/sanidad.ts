import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularAplicacion } from '../aplicacion/casos-uso/sanidad/anular-aplicacion.js';
import {
  AnimalesEnRetiro,
  ListarAplicaciones,
  ObtenerAplicacion,
  SanidadDelAnimal,
} from '../aplicacion/casos-uso/sanidad/consultar-sanidad.js';
import { EliminarAplicacion } from '../aplicacion/casos-uso/sanidad/eliminar-aplicacion.js';
import { RegistrarAplicacion } from '../aplicacion/casos-uso/sanidad/registrar-aplicacion.js';
import { RegistrarAplicaciones } from '../aplicacion/casos-uso/sanidad/registrar-aplicaciones.js';
import { SanidadControlador } from '../http/sanidad.controlador.js';
import { rutasSanidad } from '../http/sanidad.rutas.js';
import { InventarioDeGanaderiaEnMediador } from '../infraestructura/inventario-de-ganaderia-en-mediador.js';
import { ConsultasAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-aplicaciones.drizzle.js';
import { RepositorioAnimalesDrizzle } from '../infraestructura/persistencia/repositorio-animales.drizzle.js';
import { RepositorioAplicacionesDrizzle } from '../infraestructura/persistencia/repositorio-aplicaciones.drizzle.js';
import { RepositorioJornadasDrizzle } from '../infraestructura/persistencia/repositorio-jornadas.drizzle.js';
import { RepositorioProductosSanitariosDrizzle } from '../infraestructura/persistencia/repositorio-productos-sanitarios.drizzle.js';

/** Raíz de composición de la sanidad (aplicaciones y retiros): el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeSanidad() {
  const compartidas = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    repositorio: new RepositorioAplicacionesDrizzle(),
    consultas: new ConsultasAplicacionesDrizzle(),
    animales: new RepositorioAnimalesDrizzle(),
    productos: new RepositorioProductosSanitariosDrizzle(),
    jornadas: new RepositorioJornadasDrizzle(),
    inventario: new InventarioDeGanaderiaEnMediador(),
  };
  const casos = {
    listar: new ListarAplicaciones(dependencias),
    obtener: new ObtenerAplicacion(dependencias),
    enRetiro: new AnimalesEnRetiro(dependencias),
    sanidadDelAnimal: new SanidadDelAnimal(dependencias),
    registrar: new RegistrarAplicacion(dependencias),
    registrarEnSerie: new RegistrarAplicaciones(dependencias),
    anular: new AnularAplicacion(dependencias),
    eliminar: new EliminarAplicacion(dependencias),
  };
  return rutasSanidad(new SanidadControlador(casos));
}
