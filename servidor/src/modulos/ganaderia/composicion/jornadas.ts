import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { CerrarJornada } from '../aplicacion/casos-uso/jornadas/cerrar-jornada.js';
import { CrearJornada } from '../aplicacion/casos-uso/jornadas/crear-jornada.js';
import { EliminarJornada } from '../aplicacion/casos-uso/jornadas/eliminar-jornada.js';
import { ListarJornadas } from '../aplicacion/casos-uso/jornadas/listar-jornadas.js';
import { ObtenerJornada } from '../aplicacion/casos-uso/jornadas/obtener-jornada.js';
import { JornadasControlador } from '../http/jornadas.controlador.js';
import { rutasJornadas } from '../http/jornadas.rutas.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import {
  ConsultasDeDiagnosticosDrizzle,
  ConsultasDeServiciosDrizzle,
} from '../infraestructura/persistencia/consultas-de-reproduccion.drizzle.js';
import {
  DiagnosticosDeJornadaDrizzle,
  ServiciosDeJornadaDrizzle,
} from '../infraestructura/persistencia/eventos-de-reproduccion-de-jornada.drizzle.js';
import { AplicacionesDeJornadaDrizzle } from '../infraestructura/persistencia/aplicaciones-de-jornada.drizzle.js';
import { ConteosDeJornadaDrizzle } from '../infraestructura/persistencia/conteos-de-jornada.drizzle.js';
import { ControlesLecherosDeJornadaDrizzle } from '../infraestructura/persistencia/controles-de-jornada.drizzle.js';
import { ConsultasDeLecheDrizzle } from '../infraestructura/persistencia/consultas-de-leche.drizzle.js';
import { ConsultasAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-aplicaciones.drizzle.js';
import { ConsultasPesajesDrizzle } from '../infraestructura/persistencia/consultas-pesajes.drizzle.js';
import { ConsultasJornadasDrizzle } from '../infraestructura/persistencia/consultas-jornadas.drizzle.js';
import { PesajesDeJornadaDrizzle } from '../infraestructura/persistencia/pesajes-de-jornada.drizzle.js';
import { LocalidadesVisiblesDrizzle } from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { RepositorioJornadasDrizzle } from '../infraestructura/persistencia/repositorio-jornadas.drizzle.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';

const dependenciasDeJornadas = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  reloj: dependenciasCompartidas().reloj,
  repositorio: new RepositorioJornadasDrizzle(),
  consultas: new ConsultasJornadasDrizzle(),
  lotes: new RepositorioLotesDrizzle(),
  localidades: new LocalidadesVisiblesDrizzle(),
  permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
  // Cada paso que crea una clase de evento capturada en jornadas (aplicaciones, servicios…) suma aquí su fuente.
  fuentesDeEventos: [
    new PesajesDeJornadaDrizzle(new ConsultasPesajesDrizzle()),
    new ServiciosDeJornadaDrizzle(new ConsultasDeServiciosDrizzle()),
    new DiagnosticosDeJornadaDrizzle(new ConsultasDeDiagnosticosDrizzle()),
    new AplicacionesDeJornadaDrizzle(new ConsultasAplicacionesDrizzle()),
    new ControlesLecherosDeJornadaDrizzle(new ConsultasDeLecheDrizzle()),
    new ConteosDeJornadaDrizzle(),
  ],
});

/** Raíz de composición de las jornadas: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeJornadas() {
  const dependencias = dependenciasDeJornadas();
  const casos = {
    listar: new ListarJornadas(dependencias),
    obtener: new ObtenerJornada(dependencias),
    crear: new CrearJornada(dependencias),
    cerrar: new CerrarJornada(dependencias),
    eliminar: new EliminarJornada(dependencias),
  };
  return rutasJornadas(new JornadasControlador(casos));
}
