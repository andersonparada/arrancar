import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { computed, onMounted, ref, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { opcionesDeRegistros, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiAnimales } from '../../servicios/animales.api';
import { apiLotes } from '../../servicios/lotes.api';
import { apiTraslados, type ResultadoDeTraslado } from '../../servicios/traslados.api';
import { opcionesDePotreros } from '../animales/opciones-de-animal';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarPotreroObligatorio } from '../potreros/usar-potrero-obligatorio';
import {
  cantidadQueSeMueve,
  datosDeTraslado,
  edicionDeTrasladoNuevo,
  fincaDeOrigen,
  queFalta,
  resumenDelTraslado,
  saleDeLaFinca,
  type EdicionDeTraslado,
  type LoteParaMover,
} from './edicion-de-traslado';

const nombreDe = (opciones: OpcionDeRegistro[], id: string | null) =>
  opciones.find((opcion) => opcion.valor === id)?.texto ?? null;

const mensajeDe = (error: unknown, siNoHay: string) => (error instanceof Error ? error.message : siNoHay);

/** Lo que viene en la dirección (desde la ficha de un lote o de un animal): queda elegido al abrir la pantalla. */
function usarPreseleccion(edicion: Ref<EdicionDeTraslado>) {
  const consulta = useRoute().query;
  const avisos = usarAvisos();

  return async function preseleccionar(): Promise<void> {
    if (typeof consulta.loteId === 'string') {
      edicion.value.queSeMueve = 'lote';
      edicion.value.loteId = consulta.loteId;
    } else if (typeof consulta.animalId === 'string') {
      try {
        edicion.value.animales = [await apiAnimales.obtener(consulta.animalId)];
      } catch (error) {
        avisos.error(mensajeDe(error, 'No se pudo abrir el animal.'));
      }
    }
  };
}

/** Los lotes abiertos que se pueden mover; solo se piden si el usuario puede ver lotes. */
function usarLotesParaMover() {
  const sesion = usarSesion();
  const lotes = ref<LoteParaMover[]>([]);
  const puedeElegirLote = computed(() => sesion.puede('ganaderia.lotes.ver'));

  async function cargar(): Promise<void> {
    if (!puedeElegirLote.value) return;
    try {
      lotes.value = await apiLotes.listar({ estado: 'abierto' });
    } catch (error) {
      usarAvisos().error(mensajeDe(error, 'No se pudieron cargar los lotes.'));
    }
  }

  return { lotes, cargar, puedeElegirLote };
}

/** Lo que se calcula del formulario: de dónde sale, si cruza de finca, qué se ofrece y qué falta. */
function usarOpciones(edicion: Ref<EdicionDeTraslado>, lotes: Ref<LoteParaMover[]>) {
  const catalogos = usarCatalogos(['ganaderia.traslados.crear']);
  const potreroObligatorio = usarPotreroObligatorio();
  const origen = computed(() => fincaDeOrigen(edicion.value, lotes.value));
  const potreros = computed(() => opcionesDePotreros(catalogos.potreros.value, edicion.value.localidadDeDestinoId));
  return {
    fincas: catalogos.fincas,
    origen,
    potreros,
    cruzaDeFinca: computed(() => saleDeLaFinca(origen.value, edicion.value.localidadDeDestinoId)),
    opcionesDeLotes: computed(() => opcionesDeRegistros(lotes.value, (lote) => lote.nombre, true)),
    falta: computed(() => queFalta(edicion.value, lotes.value, potreroObligatorio.value)),
  };
}

type Opciones = ReturnType<typeof usarOpciones>;

/** El texto de confirmación con los nombres ya resueltos. */
function resumenDe(edicion: EdicionDeTraslado, lotes: LoteParaMover[], opciones: Opciones): string {
  const lote = edicion.queSeMueve === 'lote' ? lotes.find((candidato) => candidato.id === edicion.loteId) : undefined;
  return resumenDelTraslado(
    cantidadQueSeMueve(edicion, lotes),
    {
      origen: nombreDe(opciones.fincas.value, opciones.origen.value),
      destino: nombreDe(opciones.fincas.value, edicion.localidadDeDestinoId) ?? '',
      potrero: nombreDe(opciones.potreros.value, edicion.parcelaDeDestinoId),
      lote: lote?.nombre ?? null,
      fecha: formatearFecha(edicion.fecha),
    },
    opciones.cruzaDeFinca.value,
  );
}

/** Después de registrar: avisa el número, repite los avisos del servidor y lleva a la lista de traslados. */
async function mostrarResultado(resultado: ResultadoDeTraslado, ir: () => Promise<unknown>): Promise<void> {
  const avisos = usarAvisos();
  const { numero, anioDeNumero } = resultado.traslado;
  avisos.exito(`Traslado ${numeroConAnio(numero, anioDeNumero, '/')} registrado.`);
  resultado.avisos.forEach((aviso) => avisos.info(aviso.mensaje));
  await ir();
}

/** La pantalla Mover: elegir qué se mueve y a dónde, confirmar con un resumen y registrar el traslado. */
export function usarMover() {
  const router = useRouter();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(edicionDeTrasladoNuevo());
  const { lotes, cargar, puedeElegirLote } = usarLotesParaMover();
  const opciones = usarOpciones(edicion, lotes);
  const alAbrir = usarPreseleccion(edicion);
  onMounted(() => cargar().then(alAbrir));

  async function trasladar(): Promise<void> {
    const mensaje = resumenDe(edicion.value, lotes.value, opciones);
    const confirmado = await usarAvisos().confirmar({
      titulo: 'Confirmar el traslado',
      mensaje,
      textoConfirmar: 'Mover',
    });
    if (!confirmado) return;
    let resultado: ResultadoDeTraslado | null = null;
    const aceptado = await enviar(async () => {
      resultado = await apiTraslados.trasladar(datosDeTraslado(edicion.value, opciones.cruzaDeFinca.value));
    });
    if (aceptado && resultado) await mostrarResultado(resultado, () => router.push({ name: 'ganaderia.traslados' }));
  }

  return { edicion, enviando, errores, puedeElegirLote, ...opciones, trasladar };
}
