import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDocumentos } from '../../servicios/documentos.api';
import { apiRecepciones, type LineaPorRecibir } from '../../servicios/recepciones.api';
import { fechaDeHoy } from '../compartido/fechas';
import { usarRegistroDeDocumento } from '../documentos/usar-registro-de-documento';
import {
  costoAdicionalNuevo,
  type EdicionDeCostoAdicional,
  datosDeCostoAdicional,
  entradasARepartir,
  erroresDeCostoAdicional,
  filtrarEntradas,
  opcionesDeLineas,
  resumenDeCostoAdicional,
} from './edicion-de-costo-adicional';
import { alternarEntrada, desmarcarVisibles, marcarVisibles } from './seleccion-de-entradas';

const DIAS_ATRAS = 90;

/** Hoy menos unos días, como `AAAA-MM-DD`: desde cuándo se buscan las recepciones que reciben el costo. */
const haceDias = (dias: number): string => fechaDeHoy(new Date(Date.now() - dias * 86_400_000));

/** Las recepciones vigentes desde la fecha y, si se pide, los saldos iniciales (sin límite de fecha). */
async function traerEntradas(desde: string, conSaldos: boolean) {
  const [recepciones, saldos] = await Promise.all([
    apiDocumentos.listar({ clase: 'recepcion_de_compra', estado: 'vigente', desde: desde || undefined }),
    conSaldos ? apiDocumentos.listar({ clase: 'saldo_inicial', estado: 'vigente' }) : [],
  ]);
  return [...recepciones, ...saldos];
}

/** Las entradas que pueden recibir el costo. */
function usarEntradasDisponibles() {
  const desde = ref(haceDias(DIAS_ATRAS));
  const conSaldos = ref(false);
  const busqueda = ref('');
  const { datos, cargando, cargar } = usarCarga(
    () => traerEntradas(desde.value, conSaldos.value),
    [],
    'No se pudieron cargar las recepciones.',
  );
  watch([desde, conSaldos], () => void cargar());
  const todas = computed(() => entradasARepartir(datos.value));
  const visibles = computed(() => filtrarEntradas(todas.value, busqueda.value));
  return { desde, conSaldos, busqueda, cargando, todas, visibles };
}

/** Las líneas de factura del libro con algo pendiente; al elegir una, el monto propuesto es lo que le falta aplicar. */
function usarLineasDelLibro(edicion: Ref<EdicionDeCostoAdicional>, conLibro: boolean) {
  const { datos, cargando } = usarCarga(
    () => (conLibro ? apiRecepciones.listar() : Promise.resolve({ lineas: [] as LineaPorRecibir[] })),
    { lineas: [] as LineaPorRecibir[] },
    'No se pudieron cargar las facturas del libro.',
  );
  watch([() => edicion.value.lineaId, datos], ([id]) => {
    const linea = datos.value.lineas.find((candidata) => candidata.lineaId === id);
    if (linea) edicion.value.monto = linea.pendiente;
  });
  return { opciones: computed(() => opcionesDeLineas(datos.value.lineas)), cargando };
}

/** Marcar y desmarcar las entradas que reciben el costo. */
function usarMarcas(edicion: Ref<EdicionDeCostoAdicional>, visibles: () => string[]) {
  return {
    alternar: (id: string) => (edicion.value.elegidas = alternarEntrada(edicion.value.elegidas, id)),
    marcarVisibles: () => (edicion.value.elegidas = marcarVisibles(edicion.value.elegidas, visibles())),
    desmarcarVisibles: () => (edicion.value.elegidas = desmarcarVisibles(edicion.value.elegidas, visibles())),
  };
}

/** El formulario en blanco; quien viene de «Es costo de lo recibido» trae la línea ya elegida. */
function usarEdicionInicial(conLibro: boolean) {
  const edicion = ref(costoAdicionalNuevo(undefined, conLibro));
  const { lineaId } = useRoute().query;
  if (conLibro && typeof lineaId === 'string') edicion.value.lineaId = lineaId;
  return edicion;
}

/** El formulario de un costo adicional: origen, monto, base, entradas que lo reciben y confirmación con resumen. */
export function usarFormularioDeCostoAdicional() {
  const conLibro = usarSesion().moduloActivo('libro-de-compras');
  const edicion = usarEdicionInicial(conLibro);
  const entradas = usarEntradasDisponibles();
  const lineas = usarLineasDelLibro(edicion, conLibro);
  const registro = usarRegistroDeDocumento();
  const guardar = () =>
    registro.registrar({
      errores: () => erroresDeCostoAdicional(edicion.value),
      resumen: () => resumenDeCostoAdicional(edicion.value),
      titulo: 'Registrar costo adicional',
      enviar: () => apiDocumentos.registrarCostoAdicional(datosDeCostoAdicional(edicion.value)),
    });
  const marcas = usarMarcas(edicion, () => entradas.visibles.value.map((entrada) => entrada.movimientoId));

  return {
    edicion,
    conLibro,
    entradas,
    opcionesDeLineas: lineas.opciones,
    enviando: registro.enviando,
    errores: registro.errores,
    ...marcas,
    guardar,
  };
}
