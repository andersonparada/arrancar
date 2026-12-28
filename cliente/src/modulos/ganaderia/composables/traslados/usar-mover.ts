import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { computed, onMounted, ref, watch, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { opcionesDeRegistros, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiAnimales } from '../../servicios/animales.api';
import { apiLotes, type LoteEnLista } from '../../servicios/lotes.api';
import { apiTraslados, type DatosDeTraslado, type ResultadoDeTraslado } from '../../servicios/traslados.api';
import { avisoDeInstalacionQueSeDeja } from './instalacion-al-trasladar';
import { opcionesDePotreros } from '../animales/opciones-de-animal';
import { crearClaveDeCaptura } from '../cabezas/clave-de-captura';
import { datosDeCabezasQueViajan, sinCabezasQueViajan, textoDeLoQueViaja } from './traslado-de-cabezas';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarPotreroObligatorio } from '../potreros/usar-potrero-obligatorio';
import {
  cantidadQueSeMueve,
  datosDeTraslado,
  edicionDeTrasladoNuevo,
  fincaDeOrigen,
  loteDeCabezas,
  queFalta,
  resumenDelTraslado,
  saleDeLaFinca,
  type EdicionDeTraslado,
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
  const lotes = ref<LoteEnLista[]>([]);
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

/** Cuántas hay por categoría en el lote por cabezas elegido; al cambiar de lote, lo escrito se borra. */
function usarSaldosDelLote(edicion: Ref<EdicionDeTraslado>, lotes: Ref<LoteEnLista[]>) {
  watch(
    () => loteDeCabezas(edicion.value, lotes.value)?.id,
    async (loteId) => {
      edicion.value.cabezas = sinCabezasQueViajan();
      if (!loteId) return;
      try {
        edicion.value.cabezas.saldos = (await apiLotes.obtener(loteId)).saldos ?? [];
      } catch (error) {
        usarAvisos().error(mensajeDe(error, 'No se pudo leer cuántas cabezas hay en el lote.'));
      }
    },
  );
}

/** Lo que se manda: con cabezas, sin potrero, con lo que se va y la clave de esa captura. */
function datosParaMandar(
  edicion: EdicionDeTraslado,
  opciones: Opciones,
  clave: ReturnType<typeof crearClaveDeCaptura>,
): DatosDeTraslado {
  const datos = datosDeTraslado(edicion, opciones.cruzaDeFinca.value);
  if (!opciones.conCabezas.value) return datos;
  const conCabezas = { ...datos, parcelaDeDestinoId: null, ...datosDeCabezasQueViajan(edicion.cabezas) };
  return { ...conCabezas, claveDeCaptura: clave.para(conCabezas) };
}

/** Lo que se calcula del formulario: de dónde sale, si cruza de finca, qué se ofrece y qué falta. */
function usarOpciones(edicion: Ref<EdicionDeTraslado>, lotes: Ref<LoteEnLista[]>) {
  const catalogos = usarCatalogos(['ganaderia.traslados.crear']);
  const potreroObligatorio = usarPotreroObligatorio();
  const origen = computed(() => fincaDeOrigen(edicion.value, lotes.value));
  const potreros = computed(() => opcionesDePotreros(catalogos.potreros.value, edicion.value.localidadDeDestinoId));
  usarSaldosDelLote(edicion, lotes);
  return {
    conCabezas: computed(() => loteDeCabezas(edicion.value, lotes.value)),
    fincas: catalogos.fincas,
    origen,
    potreros,
    cruzaDeFinca: computed(() => saleDeLaFinca(origen.value, edicion.value.localidadDeDestinoId)),
    opcionesDeLotes: computed(() => opcionesDeRegistros(lotes.value, (lote) => lote.nombre, true)),
    falta: computed(() => queFalta(edicion.value, lotes.value, potreroObligatorio.value)),
  };
}

type Opciones = ReturnType<typeof usarOpciones>;

/** El texto de confirmación de un lote por cabezas. */
function resumenDeCabezasQueViajan(edicion: EdicionDeTraslado, lote: LoteEnLista | undefined, opciones: Opciones) {
  const cuantas = textoDeLoQueViaja(edicion.cabezas, lote?.cabezas ?? 0);
  const destino = nombreDe(opciones.fincas.value, edicion.localidadDeDestinoId);
  return `Se llevan ${cuantas} del lote «${lote?.nombre}» a «${destino}», el ${formatearFecha(edicion.fecha)}.`;
}

/** El texto de confirmación con los nombres ya resueltos. */
function resumenDe(edicion: EdicionDeTraslado, lotes: LoteEnLista[], opciones: Opciones): string {
  const lote = edicion.queSeMueve === 'lote' ? lotes.find((candidato) => candidato.id === edicion.loteId) : undefined;
  const viaje = { cruzaDeFinca: opciones.cruzaDeFinca.value, soloUnaParte: edicion.cabezas.parte };
  const deja = avisoDeInstalacionQueSeDeja(lote, viaje);
  if (opciones.conCabezas.value) return resumenDeCabezasQueViajan(edicion, lote, opciones) + deja;
  const resumen = resumenDelTraslado(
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
  return resumen + deja;
}

/** Después de registrar: avisa el número, repite los avisos del servidor y lleva a la lista de traslados. */
async function mostrarResultado(resultado: ResultadoDeTraslado, ir: () => Promise<unknown>): Promise<void> {
  const avisos = usarAvisos();
  const { numero, anioDeNumero } = resultado.traslado;
  avisos.exito(`Traslado ${numeroConAnio(numero, anioDeNumero, '/')} registrado.`);
  resultado.avisos.forEach((aviso) => avisos.info(aviso.mensaje));
  await ir();
}

const confirmarTraslado = (mensaje: string): Promise<boolean> =>
  usarAvisos().confirmar({ titulo: 'Confirmar el traslado', mensaje, textoConfirmar: 'Mover' });

/** La pantalla Mover: elegir qué se mueve y a dónde, confirmar con un resumen y registrar el traslado. */
export function usarMover() {
  const router = useRouter();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(edicionDeTrasladoNuevo());
  const { lotes, cargar, puedeElegirLote } = usarLotesParaMover();
  const opciones = usarOpciones(edicion, lotes);
  const alAbrir = usarPreseleccion(edicion);
  onMounted(() => cargar().then(alAbrir));
  const clave = crearClaveDeCaptura();

  async function trasladar(): Promise<void> {
    const mensaje = resumenDe(edicion.value, lotes.value, opciones);
    if (!(await confirmarTraslado(mensaje))) return;
    let resultado: ResultadoDeTraslado | null = null;
    const aceptado = await enviar(async () => {
      resultado = await apiTraslados.trasladar(datosParaMandar(edicion.value, opciones, clave));
    });
    if (aceptado) clave.usada();
    if (aceptado && resultado) await mostrarResultado(resultado, () => router.push({ name: 'ganaderia.traslados' }));
  }

  return { edicion, enviando, errores, lotes, puedeElegirLote, ...opciones, trasladar };
}
