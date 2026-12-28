import { computed } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAplicaciones, type AnimalEnRetiro } from '../../servicios/aplicaciones.api';
import { apiAnimales, type Animal } from '../../servicios/animales.api';
import { apiReproduccion, type PendientesDeReproduccion } from '../../servicios/reproduccion.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { categoriasDeCriaABuscar } from './crias';
import { areteCerrado, areteNuevo, datosDeArete } from './edicion-de-arete';
import { diagnosticoNuevo } from './edicion-de-diagnostico';
import { partoNuevo } from './edicion-de-parto';
import { servicioNuevo } from './edicion-de-servicio';
import { confirmarQueSigueCargada } from './sigue-cargada';
import { desteteNuevo, secadoNuevo } from './edicion-de-secado-y-destete';
import {
  criasSinArete,
  filasDeProximosPartos,
  filasEnRetiro,
  filasPorPalpar,
  filasPorDestetar,
  filasPorSecar,
  type FilaDePendiente,
} from './filas-de-pendientes';
import { filasDeCamadas, filasDeDestetadasSinServir, filasPorRepetirCelo } from './filas-de-cerdas';
import { algunaTiene, tiene, type Especie } from '../especies';
import { usarVentanaDeEvento } from './usar-ventana-de-evento';
import { usarVentanasDeReproduccion } from './usar-ventanas-de-reproduccion';

interface DatosDePendientes {
  reproduccion: PendientesDeReproduccion | null;
  crias: Animal[];
  enRetiro: AnimalEnRetiro[];
}

const SIN_DATOS: DatosDePendientes = { reproduccion: null, crias: [], enRetiro: [] };

/** Las crías del hato (hasta 1,000 de cada categoría) que siguen en él. */
async function criasDelHato(categorias: string[]): Promise<Animal[]> {
  const listas = await Promise.all(categorias.map((categoria) => apiAnimales.listar({ categoria, limite: 1000 })));
  return listas.flat().filter((animal) => animal.estado === 'en_hato');
}

/** Trae lo que el usuario puede ver: lo reproductivo del servidor y las crías del hato. */
function usarDatosDePendientes() {
  const sesion = usarSesion();
  const especies = usarEspeciesHabilitadas();
  return usarCarga<DatosDePendientes>(
    async () => {
      const [reproduccion, crias, enRetiro] = await Promise.all([
        sesion.puede('ganaderia.reproduccion.ver') ? apiReproduccion.pendientes() : null,
        sesion.puede('ganaderia.animales.ver') ? criasDelHato(categoriasDeCriaABuscar(especies.value)) : [],
        sesion.puede('ganaderia.sanidad.ver') ? apiAplicaciones.enRetiro() : [],
      ]);
      return { reproduccion, crias, enRetiro };
    },
    SIN_DATOS,
    'No se pudieron cargar los pendientes.',
  );
}

/** Ponerle arete a una cría sin él, sin salir de Pendientes. */
function usarVentanaDeArete(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  return usarVentanaDeEvento({
    cerrada: areteCerrado,
    preparar: (edicion) => datosDeArete(edicion),
    enviar: (datos) => apiAnimales.cambiarIdentificacion(datos.animalId, datos.cambio),
    alGuardar: async () => {
      avisos.exito('Arete puesto.');
      await alCambiar();
    },
  });
}

/** Las filas «En retiro», con la finca de cada animal solo si el usuario ve más de una (con una sola no hace falta). */
function usarFilasEnRetiro(animales: () => AnimalEnRetiro[]) {
  const catalogos = usarCatalogos(['ganaderia.animales.ver', 'ganaderia.jornadas.crear']);
  const nombreDeFinca = (localidadId: string): string | null => {
    const fincas = catalogos.fincas.value.filter((finca) => finca.valor !== null);
    return fincas.length > 1 ? (fincas.find((finca) => finca.valor === localidadId)?.texto ?? null) : null;
  };
  return computed(() => filasEnRetiro(animales(), nombreDeFinca));
}

const comoAnimal = (fila: FilaDePendiente) => ({
  id: fila.animalId,
  rotulo: fila.rotulo,
  especie: fila.especie as Especie | undefined,
});

/** En las cerdas el parto es de la camada entera; en las demás, cría por cría. */
function usarAccionesDePartoYServicio(ventanas: ReturnType<typeof usarVentanasDeReproduccion>) {
  const sesion = usarSesion();
  return {
    registrarParto: (fila: FilaDePendiente) =>
      fila.especie && tiene(fila.especie as Especie, 'camadas')
        ? ventanas.camada.abrir(comoAnimal(fila))
        : ventanas.parto.abrir(partoNuevo(comoAnimal(fila))),
    servir: (fila: FilaDePendiente) =>
      ventanas.servicio.abrir(servicioNuevo(comoAnimal(fila), sesion.usuario?.nombre ?? '')),
  };
}

/** Lo propio de las cerdas; la pantalla no lo muestra si la empresa no tiene cerdos. */
function usarListasDeCerdas(reproduccion: () => PendientesDeReproduccion | null, alCambiar: () => Promise<void>) {
  const especies = usarEspeciesHabilitadas();
  return {
    conCerdos: computed(() => algunaTiene(especies.value, 'camadas')),
    porRepetirCelo: computed(() => filasPorRepetirCelo(reproduccion()?.porRepetirCelo ?? [])),
    camadas: computed(() => filasDeCamadas(reproduccion()?.camadasPorDestetar ?? [])),
    destetadasSinServir: computed(() => filasDeDestetadasSinServir(reproduccion()?.destetadasSinServir ?? [])),
    sigueCargada: (fila: FilaDePendiente) => confirmarQueSigueCargada(fila, alCambiar),
  };
}

/**
 * La pantalla Pendientes: las listas de lo que toca hacer en el hato, cada una con la acción que lo resuelve sin salir
 * de la pantalla. Las listas reproductivas (también las crías por destetar) las calcula el servidor con los días de cada especie; las crías sin arete salen del hato.
 */
export function usarPendientes() {
  const { datos, cargando, fallo, cargar } = usarDatosDePendientes();
  const ventanas = usarVentanasDeReproduccion(cargar);
  const arete = usarVentanaDeArete(cargar);
  const hoy = computed(() => datos.value.reproduccion?.hoy ?? hoyEnIso());
  const reproduccion = computed(() => datos.value.reproduccion);

  return {
    ...{ cargando, fallo, recargar: cargar, ventanas, arete },
    enRetiro: usarFilasEnRetiro(() => datos.value.enRetiro),
    porPalpar: computed(() => filasPorPalpar(reproduccion.value?.porPalpar ?? [])),
    proximosPartos: computed(() => filasDeProximosPartos(reproduccion.value?.proximosPartos ?? [])),
    porSecar: computed(() => filasPorSecar(reproduccion.value?.porSecar ?? [])),
    porDestetar: computed(() => filasPorDestetar(reproduccion.value?.porDestetar ?? [])),
    sinArete: computed(() => criasSinArete(datos.value.crias, hoy.value)),
    palpar: (fila: FilaDePendiente) => ventanas.diagnostico.abrir(diagnosticoNuevo(comoAnimal(fila))),
    ...usarAccionesDePartoYServicio(ventanas),
    cerdas: usarListasDeCerdas(() => reproduccion.value, cargar),
    secar: (fila: FilaDePendiente) => ventanas.secado.abrir(secadoNuevo(comoAnimal(fila))),
    destetar: (fila: FilaDePendiente) => ventanas.destete.abrir(desteteNuevo(comoAnimal(fila))),
    ponerArete: (fila: FilaDePendiente) => arete.abrir(areteNuevo(comoAnimal(fila))),
  };
}
