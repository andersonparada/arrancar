import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { abrirArchivo } from '@/modulos/core/utilidades/archivos';
import { apiArticulos, type Articulo } from '../../servicios/articulos.api';
import { apiBodegas, type Bodega } from '../../servicios/bodegas.api';
import { apiMermas, type MargenDeMerma } from '../../servicios/mermas.api';
import { opcionesDeFiltro } from '../compartido/opciones-de-filtro';
import { usarVentanaDeMotivo } from '../compartido/usar-ventana-de-motivo';
import { datosDeMargen, erroresDeMargen, margenNuevo, type EdicionDeMargen } from './edicion-de-margen';
import { tituloDeMargen } from './detalles-de-margen';

/** Los artículos y las bodegas que el usuario ve, para elegirlos en el formulario. */
export function usarCatalogosDeMargen() {
  // Solo quien registra los necesita: sin el permiso no se piden (el servidor los negaría).
  const puedeRegistrar = usarSesion().puede('inventarios.mermas.crear');
  const { datos: articulos } = usarCarga(
    async () => (puedeRegistrar ? apiArticulos.listar() : []),
    [] as Articulo[],
    'No se pudieron cargar los artículos.',
  );
  const { datos: bodegas } = usarCarga(
    async () => (puedeRegistrar ? apiBodegas.listar() : []),
    [] as Bodega[],
    'No se pudieron cargar las bodegas.',
  );
  return {
    opcionesDeArticulos: computed(() => opcionesDeFiltro(articulos.value, 'Elija un artículo')),
    opcionesDeBodegas: computed(() => opcionesDeFiltro(bodegas.value, 'Todas las bodegas')),
  };
}

/** Sube el PDF si es un dictamen y registra el porcentaje. */
async function registrarMargen(edicion: EdicionDeMargen): Promise<MargenDeMerma> {
  const subido = edicion.respaldo === 'dictamen' ? await apiMermas.subirDictamen(edicion.archivo!) : null;
  return apiMermas.registrar(datosDeMargen(edicion, subido?.archivoId ?? null));
}

function usarRegistro(alRegistrar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(margenNuevo());

  const abrir = () => {
    errores.value = {};
    edicion.value = margenNuevo(true);
  };

  async function guardar(): Promise<void> {
    if (enviando.value) return;
    errores.value = erroresDeMargen(edicion.value);
    if (Object.keys(errores.value).length) return;
    const salida: { margen?: MargenDeMerma } = {};
    const aceptado = await enviar(async () => (salida.margen = await registrarMargen(edicion.value)));
    if (!aceptado) return;
    avisos.exito('Porcentaje de merma registrado.');
    salida.margen?.avisos.forEach((aviso) => avisos.info(aviso));
    edicion.value.abierta = false;
    await alRegistrar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

async function abrirDictamenDe(margen: MargenDeMerma, alFallar: (mensaje: string) => void): Promise<void> {
  try {
    abrirArchivo(await apiMermas.abrirDictamen(margen.id));
  } catch (error) {
    alFallar(error instanceof Error ? error.message : 'No se pudo abrir el dictamen.');
  }
}

/** La lista de porcentajes con lo que se hace con ellos: registrar, anular y abrir el dictamen. */
export function usarMargenes() {
  const avisos = usarAvisos();
  const {
    datos: margenes,
    cargando,
    cargar,
  } = usarCarga(() => apiMermas.listar(), [] as MargenDeMerma[], 'No se pudieron cargar los porcentajes de merma.');
  const elegido = ref<MargenDeMerma | null>(null);
  const anulacion = usarVentanaDeMotivo(
    (motivo) => apiMermas.anular(elegido.value!.id, motivo),
    async () => {
      avisos.exito(`${tituloDeMargen(elegido.value!)} anulado.`);
      await cargar();
    },
  );

  function anular(margen: MargenDeMerma): void {
    elegido.value = margen;
    anulacion.abrir();
  }

  const abrirDictamen = (margen: MargenDeMerma) => abrirDictamenDe(margen, avisos.error);

  return { margenes, cargando, elegido, anulacion, anular, abrirDictamen, registro: usarRegistro(cargar) };
}
