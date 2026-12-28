import { intercambioPorEspecies } from './intercambio-por-especies.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { crearRevisorDelCierre } from './cierre.js';
import { sembradorDeRazas } from './razas.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { CambiarIdentificacion } from '../aplicacion/casos-uso/animales/cambiar-identificacion.js';
import { CambiarPropiedad } from '../aplicacion/casos-uso/animales/cambiar-propiedad.js';
import { DarDeAltaAnimal, type AltaRegistrada } from '../aplicacion/casos-uso/animales/dar-de-alta-animal.js';
import {
  DarDeAltaAnimalDeExcel,
  type FilaDeAnimalDeExcel,
} from '../aplicacion/casos-uso/animales/dar-de-alta-animal-de-excel.js';
import { EditarAnimal } from '../aplicacion/casos-uso/animales/editar-animal.js';
import { EliminarAnimal } from '../aplicacion/casos-uso/animales/eliminar-animal.js';
import { ListarAnimales } from '../aplicacion/casos-uso/animales/listar-animales.js';
import { ObtenerAnimal } from '../aplicacion/casos-uso/animales/obtener-animal.js';
import { ProponerCategoria } from '../aplicacion/casos-uso/animales/proponer-categoria.js';
import { ReclasificarAnimal } from '../aplicacion/casos-uso/animales/reclasificar-animal.js';
import { RegistrarFierro } from '../aplicacion/casos-uso/animales/registrar-fierro.js';
import { AnimalesControlador } from '../http/animales.controlador.js';
import {
  columnasDeAnimales,
  esquemaFilaDeAnimal,
  notasDeAnimales,
  type AnimalParaExcel,
} from '../http/animales.columnas.js';
import { rutasAnimales } from '../http/animales.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { ParcelasDeGanaderiaEnMediador } from '../infraestructura/parcelas-de-ganaderia-en-mediador.js';
import { ConsultasAnimalesDrizzle } from '../infraestructura/persistencia/consultas-animales.drizzle.js';
import { ConsultasFierrosDrizzle } from '../infraestructura/persistencia/consultas-fierros.drizzle.js';
import { ConsultasRazasDrizzle } from '../infraestructura/persistencia/consultas-razas.drizzle.js';
import { HistorialesDelAnimalDrizzle } from '../infraestructura/persistencia/historiales-del-animal.drizzle.js';
import { ConsultasLotesDrizzle } from '../infraestructura/persistencia/consultas-lotes.drizzle.js';
import { PertenenciasALotesDrizzle } from '../infraestructura/persistencia/pertenencias-a-lotes.drizzle.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';
import { RepositorioPartosDrizzle } from '../infraestructura/persistencia/repositorio-de-reproduccion.drizzle.js';
import { RepositorioPesajesDrizzle } from '../infraestructura/persistencia/repositorio-pesajes.drizzle.js';
import { PesosRecientesDrizzle } from '../infraestructura/persistencia/pesos-recientes.drizzle.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { PotrerosVisiblesDrizzle } from '../infraestructura/persistencia/potreros-visibles.drizzle.js';
import {
  LocalidadesVisiblesDrizzle,
  TercerosDeLaCuentaDrizzle,
} from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { RepositorioAnimalesDrizzle } from '../infraestructura/persistencia/repositorio-animales.drizzle.js';

/** Lo que usan los casos de uso de animales; también el parto y el destete, que dan de alta y reclasifican. */
export const dependenciasDeAnimales = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  reloj: dependenciasCompartidas().reloj,
  publicadorDeEventos: dependenciasCompartidas().publicadorDeEventos,
  cierre: crearRevisorDelCierre(),
  repositorio: new RepositorioAnimalesDrizzle(),
  historiales: new HistorialesDelAnimalDrizzle(),
  consultas: new ConsultasAnimalesDrizzle(),
  configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
  localidades: new LocalidadesVisiblesDrizzle(),
  terceros: new TercerosDeLaCuentaDrizzle(),
  razas: new ConsultasRazasDrizzle(),
  fierros: new ConsultasFierrosDrizzle(),
  parcelas: new ParcelasDeGanaderiaEnMediador(),
  lotes: new RepositorioLotesDrizzle(),
  pertenencias: new PertenenciasALotesDrizzle(),
  pesajes: new RepositorioPesajesDrizzle(),
  partos: new RepositorioPartosDrizzle(),
  pesos: new PesosRecientesDrizzle(),
  permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
});

type Dependencias = ReturnType<typeof dependenciasDeAnimales>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarAnimales(dependencias),
  obtener: new ObtenerAnimal(dependencias),
  proponerCategoria: new ProponerCategoria(dependencias),
  darDeAlta: new DarDeAltaAnimal(dependencias),
  editar: new EditarAnimal(dependencias),
  cambiarIdentificacion: new CambiarIdentificacion(dependencias),
  reclasificar: new ReclasificarAnimal(dependencias),
  registrarFierro: new RegistrarFierro(dependencias),
  cambiarPropiedad: new CambiarPropiedad(dependencias),
  eliminar: new EliminarAnimal(dependencias),
});

type Casos = ReturnType<typeof casosDeUso>;

/** Cada animal con su fierro más reciente y los aretes de sus padres, con los nombres que lleva el Excel. */
async function paraExcel(casos: Casos, dependencias: Dependencias, operador: Operador) {
  const { unidadDeTrabajo, consultas } = dependencias;
  return unidadDeTrabajo.ejecutar(operador, async (): Promise<AnimalParaExcel[]> => {
    const fierros = await consultas.fierrosMasRecientes();
    const animales = await casos.listar.paraExcel(operador);
    return animales.map((animal) => ({
      ...animal,
      fierroNombre: fierros[animal.id] ?? null,
      areteDeLaMadre: animal.madreArete,
      areteDelPadre: animal.padreArete,
    }));
  });
}

/** Importa el inventario inicial (todo o nada, con ensayo) y exporta el hato; el origen va fijo en el servidor. */
function intercambioDeAnimales(casos: Casos, dependencias: Dependencias) {
  const sembrarRazas = sembradorDeRazas();
  const alta = new DarDeAltaAnimalDeExcel({ ...dependencias, darDeAlta: casos.darDeAlta, sembrarRazas });
  const potreros = new PotrerosVisiblesDrizzle();
  const referencias = {
    fincas: opcionesDe(dependencias.localidades, 'nombre', 'codigo'),
    potreros: opcionesDe(potreros, 'nombre', 'codigo'),
    lotes: opcionesDe(new ConsultasLotesDrizzle(), 'nombre', 'codigo'),
  };
  return intercambioPorEspecies((especies) =>
    crearIntercambio<AnimalParaExcel, FilaDeAnimalDeExcel>({
      nombre: 'Animales',
      columnas: columnasDeAnimales(referencias, especies),
      notasDeInstrucciones: notasDeAnimales(especies),
      validar: validadorDeZod(esquemaFilaDeAnimal),
      listar: (operador) => paraExcel(casos, dependencias, operador),
      crear: (operador, fila) => alta.ejecutar(operador, fila),
      avisarDeFila: (_fila, creado) => {
        const [aviso] = (creado as AltaRegistrada).avisos;
        return aviso ? { campo: 'arete', mensaje: aviso.mensaje } : null;
      },
    }),
  );
}

/** Raíz de composición de los animales: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeAnimales() {
  const dependencias = dependenciasDeAnimales();
  const casos = casosDeUso(dependencias);
  return rutasAnimales(new AnimalesControlador(casos), intercambioDeAnimales(casos, dependencias));
}
