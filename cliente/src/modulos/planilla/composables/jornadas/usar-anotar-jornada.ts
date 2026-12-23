import { computed, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiJornadas,
  type Jornada,
  type OpcionesDeJornada,
  type RespuestaDeJornada,
} from '../../servicios/jornadas.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarClaveDeEnvio } from '../novedades/clave-de-envio';
import {
  conPersonas,
  datosDeJornada,
  edicionDeJornada,
  jornadaNueva,
  opcionesDeCuadrillaParaAnotar,
  topeDePersonas,
  type EdicionDeJornada,
} from './edicion-de-jornada';
import { puedeIrARepartir } from './enlaces-del-reparto';
import { proponerReparto } from './propuesta-de-reparto';

const SIN_OPCIONES: OpcionesDeJornada = { cuadrillas: [], localidades: [], jornadasEnOtraLocalidad: false };

/** Las opciones para anotar y, si se corrige, la jornada anterior ya puesta en el formulario. */
function usarDatosParaAnotar(edicion: Ref<EdicionDeJornada>, corrige: string | null) {
  const anterior = ref<Jornada | null>(null);
  const carga = usarCarga(
    async () => {
      const opciones = await apiJornadas.opciones();
      if (corrige) {
        anterior.value = await apiJornadas.obtener(corrige);
        edicion.value = edicionDeJornada(anterior.value);
      }
      return opciones;
    },
    SIN_OPCIONES,
    'No se pudieron cargar las cuadrillas.',
  );
  return { opciones: carga.datos, cargando: carga.cargando, fallo: carga.fallo, anterior };
}

function usarEnvio(edicion: Ref<EdicionDeJornada>, datos: ReturnType<typeof usarDatosParaAnotar>) {
  const { enviando, errores, enviar } = usarFormulario();
  const claves = usarClaveDeEnvio();
  const resultado = ref<RespuestaDeJornada | null>(null);

  async function mandar(): Promise<void> {
    const anterior = datos.anterior.value;
    const escrito = datosDeJornada(edicion.value);
    if (anterior) {
      resultado.value = await apiJornadas.corregir(anterior.id, { ...escrito, motivo: edicion.value.motivo.trim() });
      proponerReparto(resultado.value.jornada.id, anterior.asistentes ?? []);
      return;
    }
    const jornada = { ...escrito, cuadrillaId: edicion.value.cuadrillaId ?? '' };
    resultado.value = await apiJornadas.registrar({ ...jornada, claveDeIdempotencia: claves.para(jornada) });
    claves.olvidar();
  }

  return { enviando, errores, resultado, guardar: () => enviar(mandar) };
}

/** Al elegir la cuadrilla se pone su localidad base; las unidades eran de la anterior. */
function conCuadrilla(edicion: EdicionDeJornada, opciones: OpcionesDeJornada, id: string | null): EdicionDeJornada {
  const elegida = opciones.cuadrillas.find((c) => c.id === id);
  return { ...edicion, cuadrillaId: id, localidadId: elegida?.localidadId ?? null, unidades: '' };
}

/** Anotar una jornada en el lugar de trabajo (o corregir una anterior): cuadrilla, fecha y cuántos fueron. */
export function usarAnotarJornada(corrige: string | null) {
  const edicion = ref<EdicionDeJornada>(jornadaNueva(fechaDeHoy()));
  const datos = usarDatosParaAnotar(edicion, corrige);
  const envio = usarEnvio(edicion, datos);
  const cuadrilla = computed(() => datos.opciones.value.cuadrillas.find((c) => c.id === edicion.value.cuadrillaId));
  const tope = computed(() => topeDePersonas(cuadrilla.value?.clase === 'contratista'));

  function otra(): void {
    edicion.value = { ...jornadaNueva(edicion.value.fecha) };
    envio.resultado.value = null;
  }

  return {
    ...envio,
    ...datos,
    edicion,
    cuadrilla,
    tope,
    otra,
    elegirCuadrilla: (id: string | null) => (edicion.value = conCuadrilla(edicion.value, datos.opciones.value, id)),
    cuadrillas: computed(() => opcionesDeCuadrillaParaAnotar(datos.opciones.value.cuadrillas, fechaDeHoy())),
    ponerPersonas: (personas: number) => (edicion.value = conPersonas(edicion.value, personas, tope.value)),
    puedeRepartir: puedeIrARepartir(usarSesion().puede),
  };
}
