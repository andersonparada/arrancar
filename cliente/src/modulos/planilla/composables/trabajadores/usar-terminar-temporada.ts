import { crearErrores } from '@/modulos/core/composables/usar-formulario';
import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiGruposDePago, type GrupoDePago } from '../../servicios/grupos-de-pago.api';
import {
  apiTrabajadores,
  type CausaDeFin,
  type ResultadoDeTerminacionEnLote,
  type Trabajador,
} from '../../servicios/trabajadores.api';
import {
  alternarPersona,
  conCausaDelLote,
  conCausaPropia,
  conConstanciaEscrita,
  conOtraCausa,
  datosDeTemporada,
  desmarcarTodas,
  marcarTodas,
  personasConOtraCausa,
  problemasDeTemporada,
  rechazadasPorElServidor,
  quitarDelLote,
  resumenDeTemporada,
  temporadaNueva,
  type EdicionDeTemporada,
} from './edicion-de-temporada';
import { avisosDeLaTemporada, personasParaTerminar, personasQueNoCalzan } from './lista-y-resultado-de-temporada';

const SIN_PERSONAS: Trabajador[] = [];
const SIN_GRUPOS: GrupoDePago[] = [];
const CODIGO_DE_CAUSA = 'causa_no_corresponde_al_contrato';

/** Los grupos son solo un filtro: si quien mira no puede verlos, la lista sale completa. */
const gruposVisibles = (): Promise<GrupoDePago[]> => apiGruposDePago.listar().catch(() => SIN_GRUPOS);

/** Pide confirmar con el resumen y manda el lote; `null` si no se confirmó. Los errores los maneja quien llama. */
async function terminarElLote(edicion: EdicionDeTemporada): Promise<ResultadoDeTerminacionEnLote | null> {
  const confirmado = await usarAvisos().confirmar({
    titulo: 'Terminar temporada',
    mensaje: resumenDeTemporada(edicion),
    textoConfirmar: 'Terminar relaciones',
    peligroso: true,
  });
  return confirmado ? apiTrabajadores.terminarEnLote(datosDeTemporada(edicion)) : null;
}

/** El siguiente paso (la planilla de finiquito) solo se ofrece si la empresa liquida en Arrancar y la persona puede crearla. */
function usarPuedeLiquidar(): ComputedRef<boolean> {
  const sesion = usarSesion();
  return computed(
    () => sesion.config('planilla.finiquito.habilitado', true) && sesion.puede('planilla.planillas.crear'),
  );
}

type Edicion = Ref<EdicionDeTemporada>;

/** Marcar y desmarcar personas, ponerles otra causa o quitarlas del lote, sobre la lista que se ve. */
function usarMarcas(edicion: Edicion, visibles: ComputedRef<Trabajador[]>) {
  const idsVisibles = (): string[] => visibles.value.map((p) => p.id);
  return {
    alternar: (id: string) => (edicion.value = alternarPersona(edicion.value, id)),
    marcarVisibles: () => (edicion.value = marcarTodas(edicion.value, idsVisibles())),
    desmarcarVisibles: () => (edicion.value = desmarcarTodas(edicion.value, idsVisibles())),
    quitar: (id: string) => (edicion.value = quitarDelLote(edicion.value, id)),
    ponerCausa: (id: string, causa: CausaDeFin | null) => (edicion.value = conCausaPropia(edicion.value, id, causa)),
    otraCausa: (id: string) => (edicion.value = conOtraCausa(edicion.value, id)),
    constaPorEscrito: (id: string, consta: boolean) =>
      (edicion.value = conConstanciaEscrita(edicion.value, id, consta)),
    cambiarCausaDelLote: (causa: CausaDeFin) => (edicion.value = conCausaDelLote(edicion.value, causa)),
  };
}

/** Qué hacer con el error del lote: si son personas sin causa que les sirva, se marcan; si no, se avisa. */
function alFallar(error: unknown, edicion: Edicion, errores: Ref<Record<string, string>>): void {
  if (error instanceof ErrorApi && error.codigo === CODIGO_DE_CAUSA) {
    const sinCalzar = personasQueNoCalzan(error.detalles);
    edicion.value = { ...edicion.value, sinCalzar };
    errores.value = problemasDeTemporada(edicion.value);
    if (!sinCalzar.length) usarAvisos().error(error.message);
    return;
  }
  usarAvisos().error(error instanceof Error ? error.message : 'No se pudieron terminar las relaciones.');
}

/** Valida, confirma con el resumen y termina el lote; al acabar deja el resultado y vacía la selección. */
function usarEnvio(edicion: Edicion, alTerminar: () => void) {
  const avisos = usarAvisos();
  const errores = crearErrores();
  const enviando = ref(false);
  const resultado = ref<ResultadoDeTerminacionEnLote | null>(null);

  async function terminar(): Promise<void> {
    errores.value = problemasDeTemporada(edicion.value);
    if (Object.keys(errores.value).length || enviando.value) return;
    enviando.value = true;
    try {
      const respuesta = await terminarElLote(edicion.value);
      if (!respuesta) return;
      resultado.value = respuesta;
      edicion.value = { ...temporadaNueva(), fechaDeFin: edicion.value.fechaDeFin };
      const n = respuesta.terminadas.length;
      avisos.exito(`Se terminó la relación de ${n} ${n === 1 ? 'persona' : 'personas'}.`);
      alTerminar();
    } catch (error) {
      alFallar(error, edicion, errores);
    } finally {
      enviando.value = false;
    }
  }

  return { errores, enviando, resultado, terminar };
}

/**
 * «Terminar temporada»: se marcan las personas (con filtro por grupo y buscador), se escribe el último día y la causa
 * y se termina todo el lote de una vez. Las causas propias (renuncia, mutuo acuerdo y las demás) se eligen por persona;
 * si el servidor dice que a algunas no les corresponde fin de plazo u obra, van aparte para darles otra causa o quitarlas.
 */
export function usarTerminarTemporada() {
  const personas = usarCarga(() => apiTrabajadores.listar(), SIN_PERSONAS, 'No se pudieron cargar los trabajadores.');
  const grupos = usarCarga(gruposVisibles, SIN_GRUPOS, 'No se pudieron cargar los grupos de pago.');
  const edicion = ref<EdicionDeTemporada>(temporadaNueva());
  const filtro = ref<{ grupoDePagoId: string | null; texto: string }>({ grupoDePagoId: null, texto: '' });
  const visibles = computed(() => personasParaTerminar(personas.datos.value, filtro.value));
  const nombreDe = (id: string): string => personas.datos.value.find((p) => p.id === id)?.nombre ?? 'Persona';
  const envio = usarEnvio(edicion, () => void personas.cargar());

  return {
    ...envio,
    ...usarMarcas(edicion, visibles),
    cargando: personas.cargando,
    grupos: grupos.datos,
    edicion,
    filtro,
    visibles,
    nombreDe,
    aparte: computed(() => personasConOtraCausa(edicion.value).map((id) => ({ id, nombre: nombreDe(id) }))),
    avisosDelResultado: computed(() =>
      envio.resultado.value ? avisosDeLaTemporada(envio.resultado.value, nombreDe) : [],
    ),
    rechazadas: computed(() => rechazadasPorElServidor(edicion.value)),
    puedeLiquidar: usarPuedeLiquidar(),
  };
}
