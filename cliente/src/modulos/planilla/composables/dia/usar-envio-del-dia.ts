import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { RespuestaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import { usarClaveDeEnvio } from '../novedades/clave-de-envio';
import { personaAEnviar } from '../trabajadores/edicion-de-alta-rapida';
import { nombreDe, tarjetasQueViajan, type PersonaDelDiaEnEdicion } from './edicion-del-dia';
import { contenidoDelDia, quienesViajan } from './envio-del-dia';
import { erroresDeLasNuevasDelDia, erroresSinCasilla, type LoEnviado } from './errores-del-envio';
import { queImpideGuardar } from './impedimentos-del-dia';
import { sumasDelDia } from './textos-del-dia';
import type { EstadoDelDia } from './usar-borrador-del-dia';

export interface ResultadoDelDiaGuardado {
  fecha: string;
  sumas: string[];
  avisos: RespuestaDelDia['avisos'];
}

interface Borrador {
  apagar: () => Promise<void>;
  encender: () => void;
  darPorGuardado: () => void;
}

/** Antes de dar de alta: si alguien nuevo se parece a alguien registrado, se pregunta (no lo impide). */
async function sigueConDuplicados(personas: PersonaDelDiaEnEdicion[]): Promise<boolean> {
  const nuevas = personas.filter((p) => p.nueva);
  if (!nuevas.length) return true;
  const posibles = await apiDiasDeCuadrilla
    .posiblesDuplicados(nuevas.map((p) => personaAEnviar(p.nueva!)))
    .then((r) => r.posibles)
    .catch(() => []);
  const parecidas = nuevas.filter((_, i) => posibles[i]).map(nombreDe);
  if (!parecidas.length) return true;
  return usarAvisos().confirmar({
    titulo: '¿Es una persona nueva?',
    mensaje: `Ya hay alguien registrado que se parece a ${parecidas.join(', ')}. Si es la misma persona, cancele y búsquela en «Agregar a alguien».`,
    textoConfirmar: 'Es otra persona, guardar',
  });
}

/** Lo que se manda y sus sumas se toman antes de enviar: la respuesta habla de eso, no de lo que haya después. */
function prepararEnvio({ pantalla, dia, formas }: EstadoDelDia) {
  const { cuadrilla, localidadId, fecha } = pantalla.value!;
  const consulta = { cuadrillaId: cuadrilla.id, localidadId, fecha };
  const contenido = { ...consulta, ...contenidoDelDia({ dia: dia.value, formas: formas.value }) };
  const enviado = {
    personas: quienesViajan(dia.value),
    labores: tarjetasQueViajan(dia.value),
    formas: formas.value,
  };
  return { fecha, contenido, enviado, sumas: sumasDelDia(dia.value, formas.value) };
}

/** Los rechazos del servidor: los de personas nuevas en su casilla y los demás en la barra, hasta que se corrija. */
function usarRechazos({ dia }: EstadoDelDia) {
  const formulario = usarFormulario();
  const enviado = shallowRef<LoEnviado>({ personas: [], labores: [], formas: new Map() });
  const rechazos = ref<string[]>([]);
  watch(dia, () => (rechazos.value = []), { deep: true });
  return {
    formulario,
    rechazos,
    erroresDeAltas: computed(() => erroresDeLasNuevasDelDia(formulario.errores.value, enviado.value.personas)),
    repartir(mandado: LoEnviado, errores: Record<string, string>): void {
      enviado.value = mandado;
      rechazos.value = erroresSinCasilla(errores, mandado);
    },
    olvidar(): void {
      formulario.errores.value = {};
      rechazos.value = [];
    },
  };
}

interface Envio {
  estado: EstadoDelDia;
  borrador: Borrador;
  resultado: Ref<ResultadoDelDiaGuardado | null>;
  rechazo: ReturnType<typeof usarRechazos>;
}

/** Una petición con su clave. Si mientras tanto cambió la pantalla, lo que responda ya no es de ella y se descarta. */
function usarGuardadoDelDia({ estado, borrador, resultado, rechazo }: Envio) {
  const { errores, enviar } = rechazo.formulario;
  const claves = usarClaveDeEnvio();

  async function mandar(sigue: () => boolean): Promise<void> {
    const { fecha, contenido, enviado, sumas } = prepararEnvio(estado);
    const bien = await enviar(async () => {
      const dia = { ...contenido, claveDeIdempotencia: claves.para(contenido) };
      const { avisos } = await apiDiasDeCuadrilla.guardar(dia);
      claves.olvidar();
      if (!sigue()) return;
      resultado.value = { fecha, sumas, avisos };
      borrador.darPorGuardado();
    });
    if (bien || !sigue()) return;
    rechazo.repartir(enviado, errores.value);
    borrador.encender();
  }

  return async function guardarElDia(pantalla: unknown): Promise<void> {
    const sigue = () => estado.pantalla.value === pantalla;
    if (!(await sigueConDuplicados(estado.dia.value.personas)) || !sigue()) return;
    await borrador.apagar();
    if (sigue()) await mandar(sigue);
  };
}

/** Guardado sencillo: el botón se bloquea y repetir el mismo contenido no duplica el día. */
export function usarEnvioDelDia(estado: EstadoDelDia, borrador: Borrador) {
  const resultado = ref<ResultadoDelDiaGuardado | null>(null);
  const guardando = ref(false);
  const rechazo = usarRechazos(estado);
  const guardarElDia = usarGuardadoDelDia({ estado, borrador, resultado, rechazo });
  const impide = computed(() => queImpideGuardar({ dia: estado.dia.value, formas: estado.formas.value }));
  watch(estado.pantalla, () => {
    resultado.value = null;
    rechazo.olvidar();
  });

  async function guardar(): Promise<void> {
    if (guardando.value || impide.value || !estado.pantalla.value) return;
    guardando.value = true;
    try {
      await guardarElDia(estado.pantalla.value);
    } finally {
      guardando.value = false;
    }
  }

  const { rechazos, erroresDeAltas } = rechazo;
  return { guardando, impide, resultado, guardar, erroresDeAltas, rechazos };
}
