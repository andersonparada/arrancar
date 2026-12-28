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
import { RegistrarAplicacionDeLote } from '../aplicacion/casos-uso/sanidad/registrar-aplicacion-de-lote.js';
import { RegistrarAplicaciones } from '../aplicacion/casos-uso/sanidad/registrar-aplicaciones.js';
import { SanidadControlador } from '../http/sanidad.controlador.js';
import { rutasSanidad } from '../http/sanidad.rutas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { InventarioDeGanaderiaEnMediador } from '../infraestructura/inventario-de-ganaderia-en-mediador.js';
import { ConsultasAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-aplicaciones.drizzle.js';
import { RepositorioAnimalesDrizzle } from '../infraestructura/persistencia/repositorio-animales.drizzle.js';
import { RepositorioAplicacionesDrizzle } from '../infraestructura/persistencia/repositorio-aplicaciones.drizzle.js';
import { RepositorioJornadasDrizzle } from '../infraestructura/persistencia/repositorio-jornadas.drizzle.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';
import { RepositorioMovimientosDeLoteDrizzle } from '../infraestructura/persistencia/repositorio-movimientos-de-lote.drizzle.js';
import { RepositorioProductosSanitariosDrizzle } from '../infraestructura/persistencia/repositorio-productos-sanitarios.drizzle.js';

function dependenciasDeSanidad() {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    repositorio: new RepositorioAplicacionesDrizzle(),
    consultas: new ConsultasAplicacionesDrizzle(),
    animales: new RepositorioAnimalesDrizzle(),
    productos: new RepositorioProductosSanitariosDrizzle(),
    jornadas: new RepositorioJornadasDrizzle(),
    inventario: new InventarioDeGanaderiaEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    lotes: new RepositorioLotesDrizzle(),
    movimientos: new RepositorioMovimientosDeLoteDrizzle(),
  };
}

/** Raíz de composición de la sanidad (aplicaciones y retiros): el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeSanidad() {
  const dependencias = dependenciasDeSanidad();
  const casos = {
    listar: new ListarAplicaciones(dependencias),
    obtener: new ObtenerAplicacion(dependencias),
    enRetiro: new AnimalesEnRetiro(dependencias),
    sanidadDelAnimal: new SanidadDelAnimal(dependencias),
    registrar: new RegistrarAplicacion(dependencias),
    registrarEnLote: new RegistrarAplicacionDeLote(dependencias),
    registrarEnSerie: new RegistrarAplicaciones(dependencias),
    anular: new AnularAplicacion(dependencias),
    eliminar: new EliminarAplicacion(dependencias),
  };
  return rutasSanidad(new SanidadControlador(casos));
}
