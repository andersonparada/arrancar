import { crearRevisorDelCierre } from './cierre.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import {
  ConsultarBalanceDeLeche,
  ListarControlesLecheros,
  ListarOrdenos,
  ObtenerControlLechero,
  ObtenerOrdeno,
} from '../aplicacion/casos-uso/leche/consultar-leche.js';
import { CorregirControlLechero } from '../aplicacion/casos-uso/leche/corregir-control-lechero.js';
import { CorregirOrdeno } from '../aplicacion/casos-uso/leche/corregir-ordeno.js';
import { EliminarControlLechero } from '../aplicacion/casos-uso/leche/eliminar-control-lechero.js';
import { EliminarOrdeno } from '../aplicacion/casos-uso/leche/eliminar-ordeno.js';
import { RegistrarControlesLecheros } from '../aplicacion/casos-uso/leche/registrar-controles-lecheros.js';
import { RegistrarControlLechero } from '../aplicacion/casos-uso/leche/registrar-control-lechero.js';
import { RegistrarOrdeno } from '../aplicacion/casos-uso/leche/registrar-ordeno.js';
import { LecheControlador } from '../http/leche.controlador.js';
import { rutasLeche } from '../http/leche.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import {
  ConfiguracionDeLecheEnConfiguracion,
  RegimenDeLaEmpresaEnMediador,
} from '../infraestructura/referencias-de-leche-en-el-sistema.js';
import { ConsultasAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-aplicaciones.drizzle.js';
import { ConsultasDeLecheDrizzle } from '../infraestructura/persistencia/consultas-de-leche.drizzle.js';
import {
  LocalidadesVisiblesDrizzle,
  TercerosDeLaCuentaDrizzle,
} from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { RepositorioAnimalesDrizzle } from '../infraestructura/persistencia/repositorio-animales.drizzle.js';
import {
  RepositorioControlesLecherosDrizzle,
  RepositorioOrdenosDrizzle,
} from '../infraestructura/persistencia/repositorio-de-leche.drizzle.js';
import { RepositorioJornadasDrizzle } from '../infraestructura/persistencia/repositorio-jornadas.drizzle.js';

const comunes = () => {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    consultas: new ConsultasDeLecheDrizzle(),
    aplicaciones: new ConsultasAplicacionesDrizzle(),
  };
};

const dependenciasDeOrdenos = () => ({
  ...comunes(),
  repositorio: new RepositorioOrdenosDrizzle(),
  localidades: new LocalidadesVisiblesDrizzle(),
  terceros: new TercerosDeLaCuentaDrizzle(),
  configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
  regimen: new RegimenDeLaEmpresaEnMediador(),
  publicadorDeEventos: dependenciasCompartidas().publicadorDeEventos,
  cierre: crearRevisorDelCierre(),
});

const dependenciasDeControles = () => ({
  ...comunes(),
  repositorio: new RepositorioControlesLecherosDrizzle(),
  animales: new RepositorioAnimalesDrizzle(),
  jornadas: new RepositorioJornadasDrizzle(),
  configuracion: new ConfiguracionDeLecheEnConfiguracion(),
  permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
});

/** Raíz de composición de la leche (ordeños, entregas, controles y balance): el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeLeche() {
  const ordenos = dependenciasDeOrdenos();
  const controles = dependenciasDeControles();
  const casos = {
    listarOrdenos: new ListarOrdenos(ordenos),
    obtenerOrdeno: new ObtenerOrdeno(ordenos),
    registrarOrdeno: new RegistrarOrdeno(ordenos),
    corregirOrdeno: new CorregirOrdeno(ordenos),
    eliminarOrdeno: new EliminarOrdeno(ordenos),
    balance: new ConsultarBalanceDeLeche(ordenos),
    listarControles: new ListarControlesLecheros(controles),
    obtenerControl: new ObtenerControlLechero(controles),
    registrarControl: new RegistrarControlLechero(controles),
    registrarControlesEnSerie: new RegistrarControlesLecheros(controles),
    corregirControl: new CorregirControlLechero(controles),
    eliminarControl: new EliminarControlLechero(controles),
  };
  return rutasLeche(new LecheControlador(casos));
}
