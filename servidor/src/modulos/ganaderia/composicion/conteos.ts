import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AbrirConteo } from '../aplicacion/casos-uso/conteos/abrir-conteo.js';
import {
  AnotarAnimalContado,
  ListarAnimalesVistosDelConteo,
  QuitarAnimalContado,
} from '../aplicacion/casos-uso/conteos/animal-contado.js';
import { AnularConteo } from '../aplicacion/casos-uso/conteos/anular-conteo.js';
import { CerrarConteo } from '../aplicacion/casos-uso/conteos/cerrar-conteo.js';
import {
  ListarConteos,
  ListarFaltantesDelConteo,
  ObtenerConteo,
} from '../aplicacion/casos-uso/conteos/consultar-conteos.js';
import type { DependenciasDeConteos } from '../aplicacion/casos-uso/conteos/dependencias-de-conteos.js';
import { RegistrarAnimalesContados } from '../aplicacion/casos-uso/conteos/registrar-animales-contados.js';
import { RegistrarBaja } from '../aplicacion/casos-uso/bajas/registrar-baja.js';
import { RegistrarFaltanteDelConteo } from '../aplicacion/casos-uso/conteos/registrar-faltante-del-conteo.js';
import { RegistrarLineasDeConteo } from '../aplicacion/casos-uso/conteos/registrar-lineas-de-conteo.js';
import { ConteosControlador } from '../http/conteos.controlador.js';
import { rutasConteos } from '../http/conteos.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { ParcelasDeGanaderiaEnMediador } from '../infraestructura/parcelas-de-ganaderia-en-mediador.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { CabezasDelHatoDrizzle } from '../infraestructura/persistencia/cabezas-del-hato.drizzle.js';
import { ConsultasConteosDrizzle } from '../infraestructura/persistencia/consultas-conteos.drizzle.js';
import { LocalidadesVisiblesDrizzle } from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { RepositorioAnimalesDrizzle } from '../infraestructura/persistencia/repositorio-animales.drizzle.js';
import { RepositorioConteosDrizzle } from '../infraestructura/persistencia/repositorio-conteos.drizzle.js';
import { RepositorioJornadasDrizzle } from '../infraestructura/persistencia/repositorio-jornadas.drizzle.js';
import { RegistrarEntradaDeCabezas } from '../aplicacion/casos-uso/movimientos-de-lote/registrar-entrada.js';
import { RegistrarSobranteDelConteo } from '../aplicacion/casos-uso/conteos/registrar-sobrante-del-conteo.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';
import { RepositorioMovimientosDeLoteDrizzle } from '../infraestructura/persistencia/repositorio-movimientos-de-lote.drizzle.js';
import { dependenciasDeMovimientos } from './movimientos-de-lote.js';
import { crearRevisorDelCierre } from './cierre.js';
import { dependenciasDeBajas } from './salidas.js';

export const dependenciasDeConteos = (): DependenciasDeConteos => {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    repositorio: new RepositorioConteosDrizzle(),
    consultas: new ConsultasConteosDrizzle(),
    hato: new CabezasDelHatoDrizzle(),
    localidades: new LocalidadesVisiblesDrizzle(),
    jornadas: new RepositorioJornadasDrizzle(),
    animales: new RepositorioAnimalesDrizzle(),
    parcelas: new ParcelasDeGanaderiaEnMediador(),
    configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
    cierre: crearRevisorDelCierre(),
    permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
    bajas: new RegistrarBaja(dependenciasDeBajas()),
    lotes: new RepositorioLotesDrizzle(),
    libro: new RepositorioMovimientosDeLoteDrizzle(),
    entradas: new RegistrarEntradaDeCabezas(dependenciasDeMovimientos()),
  };
};

/** Raíz de composición del conteo físico: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeConteos() {
  const dependencias = dependenciasDeConteos();
  const casos = {
    listar: new ListarConteos(dependencias),
    obtener: new ObtenerConteo(dependencias),
    abrir: new AbrirConteo(dependencias),
    lineas: new RegistrarLineasDeConteo(dependencias),
    animales: new RegistrarAnimalesContados(dependencias),
    anotarAnimal: new AnotarAnimalContado(dependencias),
    quitarAnimal: new QuitarAnimalContado(dependencias),
    animalesVistos: new ListarAnimalesVistosDelConteo(dependencias),
    cerrar: new CerrarConteo(dependencias),
    anular: new AnularConteo(dependencias),
    faltantes: new ListarFaltantesDelConteo(dependencias),
    faltante: new RegistrarFaltanteDelConteo(dependencias),
    sobrante: new RegistrarSobranteDelConteo(dependencias),
  };
  return rutasConteos(new ConteosControlador(casos));
}
