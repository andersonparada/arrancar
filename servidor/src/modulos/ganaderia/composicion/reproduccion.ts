import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDeCamada } from '../aplicacion/casos-uso/reproduccion/dependencias-de-reproduccion.js';
import { AnularParto } from '../aplicacion/casos-uso/reproduccion/anular-parto.js';
import {
  ListarDiagnosticos,
  ListarPartos,
  ListarServicios,
  ObtenerDiagnostico,
  ObtenerParto,
  ObtenerServicio,
} from '../aplicacion/casos-uso/reproduccion/consultar-reproduccion.js';
import {
  EliminarDiagnostico,
  EliminarServicio,
} from '../aplicacion/casos-uso/reproduccion/eliminar-eventos-de-reproduccion.js';
import { AnularDesteteDeCamada } from '../aplicacion/casos-uso/reproduccion/anular-destete-de-camada.js';
import { RegistrarDesteteDeCamada } from '../aplicacion/casos-uso/reproduccion/registrar-destete-de-camada.js';
import { RegistrarCamada } from '../aplicacion/casos-uso/reproduccion/registrar-camada.js';
import { RegistrarDestete } from '../aplicacion/casos-uso/reproduccion/registrar-destete.js';
import { RegistrarDiagnostico } from '../aplicacion/casos-uso/reproduccion/registrar-diagnostico.js';
import { RegistrarParto } from '../aplicacion/casos-uso/reproduccion/registrar-parto.js';
import { RegistrarSecado } from '../aplicacion/casos-uso/reproduccion/registrar-secado.js';
import { RegistrarServicio } from '../aplicacion/casos-uso/reproduccion/registrar-servicio.js';
import { PendientesDeReproduccion } from '../aplicacion/casos-uso/reproduccion/pendientes-de-reproduccion.js';
import { ReproduccionDeLaHembra } from '../aplicacion/casos-uso/reproduccion/reproduccion-de-la-hembra.js';
import { ReproduccionControlador } from '../http/reproduccion.controlador.js';
import { rutasReproduccion } from '../http/reproduccion.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import {
  ConsultasDeDiagnosticosDrizzle,
  ConsultasDePartosDrizzle,
  ConsultasDeServiciosDrizzle,
} from '../infraestructura/persistencia/consultas-de-reproduccion.drizzle.js';
import { ConsultasDePendientesDeReproduccionDrizzle } from '../infraestructura/persistencia/pendientes-de-reproduccion.drizzle.js';
import {
  RepositorioDiagnosticosDrizzle,
  RepositorioLactanciasDrizzle,
  RepositorioPartosDrizzle,
  RepositorioServiciosDrizzle,
} from '../infraestructura/persistencia/repositorio-de-reproduccion.drizzle.js';
import { RepositorioAnimalesDrizzle } from '../infraestructura/persistencia/repositorio-animales.drizzle.js';
import { DestetesDeCamadaDrizzle } from '../infraestructura/persistencia/destetes-de-camada.drizzle.js';
import { RetirosDeLotesDrizzle } from '../infraestructura/persistencia/lotes-en-retiro.drizzle.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';
import { RepositorioMovimientosDeLoteDrizzle } from '../infraestructura/persistencia/repositorio-movimientos-de-lote.drizzle.js';
import { RepositorioJornadasDrizzle } from '../infraestructura/persistencia/repositorio-jornadas.drizzle.js';
import { dependenciasDeAnimales } from './animales.js';

const dependenciasDeReproduccion = () => {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    servicios: new RepositorioServiciosDrizzle(),
    diagnosticos: new RepositorioDiagnosticosDrizzle(),
    partos: new RepositorioPartosDrizzle(),
    lactancias: new RepositorioLactanciasDrizzle(),
    consultasDeServicios: new ConsultasDeServiciosDrizzle(),
    consultasDeDiagnosticos: new ConsultasDeDiagnosticosDrizzle(),
    consultasDePartos: new ConsultasDePartosDrizzle(),
    consultasDePendientes: new ConsultasDePendientesDeReproduccionDrizzle(),
    destetes: new DestetesDeCamadaDrizzle(),
    movimientos: new RepositorioMovimientosDeLoteDrizzle(),
    animales: new RepositorioAnimalesDrizzle(),
    jornadas: new RepositorioJornadasDrizzle(),
    configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
  };
};

const conElLibroDeCabezas = <T extends object>(dependencias: T) => ({
  ...dependencias,
  lotes: new RepositorioLotesDrizzle(),
  retiros: new RetirosDeLotesDrizzle(),
});

/** Los que además mueven el libro de cabezas. */
const casosDeCamada = (dependencias: DependenciasDeCamada) => ({
  anularParto: new AnularParto(dependencias),
  registrarCamada: new RegistrarCamada(dependencias),
  destetarCamada: new RegistrarDesteteDeCamada(dependencias),
  anularDesteteDeCamada: new AnularDesteteDeCamada(dependencias),
});

/** Raíz de composición de la reproducción: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeReproduccion() {
  const dependencias = dependenciasDeReproduccion();
  const delHato = { ...dependencias, hato: dependenciasDeAnimales() };
  const deCamada = conElLibroDeCabezas(delHato);
  const casos = {
    listarServicios: new ListarServicios(dependencias),
    obtenerServicio: new ObtenerServicio(dependencias),
    registrarServicio: new RegistrarServicio(dependencias),
    eliminarServicio: new EliminarServicio(dependencias),
    listarDiagnosticos: new ListarDiagnosticos(dependencias),
    obtenerDiagnostico: new ObtenerDiagnostico(dependencias),
    registrarDiagnostico: new RegistrarDiagnostico(dependencias),
    eliminarDiagnostico: new EliminarDiagnostico(dependencias),
    listarPartos: new ListarPartos(dependencias),
    obtenerParto: new ObtenerParto(dependencias),
    registrarParto: new RegistrarParto(delHato),
    ...casosDeCamada(deCamada),
    secar: new RegistrarSecado(dependencias),
    destetar: new RegistrarDestete(delHato),
    deLaHembra: new ReproduccionDeLaHembra(dependencias),
    pendientes: new PendientesDeReproduccion(dependencias),
  };
  return rutasReproduccion(new ReproduccionControlador(casos));
}
