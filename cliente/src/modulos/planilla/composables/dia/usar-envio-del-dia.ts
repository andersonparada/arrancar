import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import { motivoDeSalida } from '@/modulos/core/acceso/motivo-de-salida';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { RespuestaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import { usarClaveDeEnvio } from '../novedades/clave-de-envio';
import { personaAEnviar } from '../trabajadores/edicion-de-alta-rapida';
import { recordarElDia } from './dia-por-seguir';
import { nombreDe, type PersonaDelDiaEnEdicion } from './edicion-del-dia';
import { contenidoDelDia, quienesViajan } from './envio-del-dia';
import { erroresDeLasNuevasDelDia, rechazosDelDia, type LoEnviado } from './errores-del-envio';
import { avisoDeSesionVencida, falloDelEnvio, type FalloDelEnvio } from './fallos-del-envio';
import { queImpideGuardar } from './impedimentos-del-dia';
import { tarjetasOrdenadas } from './orden-del-dia';
import { avisosDeSinMarcar } from './sin-marcar-del-dia';
import { sumasDelDia } from './textos-del-dia';
import type { EstadoDelDia } from './usar-borrador-del-dia';

export interface ResultadoDelDiaGuardado {
  fecha: string;
  correccion: boolean;
  sumas: string[];
  avisos: RespuestaDelDia['avisos'];
}

interface Borrador {
  apagar: () => Promise<void>;
  encender: () => void;
  darPorGuardado: () => void;
  guardadoEn?: () => string | null;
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
function prepararEnvio({ pantalla, dia, formas, guardado }: EstadoDelDia, motivo: string) {
  const { cuadrilla, localidadId, fecha } = pantalla.value!;
  const delDia = contenidoDelDia({ dia: dia.value, formas: formas.value });
  const abierto = guardado?.value ?? null;
  const contenido = abierto
    ? { ...delDia, version: abierto.version, motivo: motivo.trim() || null }
    : { ...delDia, cuadrillaId: cuadrilla.id, localidadId, fecha };
  const enviado: LoEnviado = {
    personas: quienesViajan(dia.value),
    labores: tarjetasOrdenadas(dia.value),
    formas: formas.value,
    mostradas: dia.value.personas,
  };
  const [sumas, sinMarcar] = [sumasDelDia(dia.value, formas.value), avisosDeSinMarcar(dia.value)];
  return { fecha, cuadrillaId: cuadrilla.id, abierto, contenido, enviado, sumas, sinMarcar };
}

type Preparado = ReturnType<typeof prepararEnvio>;

function mandarAlServidor({ abierto, contenido }: Preparado, claveDeIdempotencia: string) {
  const envio = { ...contenido, claveDeIdempotencia };
  return abierto ? apiDiasDeCuadrilla.corregir(abierto.id, envio as never) : apiDiasDeCuadrilla.guardar(envio as never);
}

/** Los rechazos de personas nuevas, en la posición en que se ven sus fichas. */
const erroresEnSusFichas = (errores: Ref<Record<string, string>>, enviado: Ref<LoEnviado>) =>
  computed(() => erroresDeLasNuevasDelDia(errores.value, enviado.value.personas, enviado.value.mostradas));

/** Por qué no se guardó y, si el servidor lo pide, el motivo del cambio. */
function usarFallo() {
  return { fallo: ref<FalloDelEnvio | null>(null), motivo: ref(''), pideMotivo: ref(false) };
}

type Rechazo = ReturnType<typeof usarFallo> & { errores: Ref<Record<string, string>>; rechazos: Ref<string[]> };

/** Al cambiar de día nada de lo anterior sigue a la vista. */
function olvidarRechazo({ errores, rechazos, fallo, motivo, pideMotivo }: Rechazo): void {
  errores.value = {};
  rechazos.value = [];
  fallo.value = null;
  motivo.value = '';
  pideMotivo.value = false;
}

/** Los rechazos del servidor: los de personas nuevas en su casilla y los demás en la barra, hasta que se corrija. */
function usarRechazos({ dia }: EstadoDelDia) {
  const formulario = usarFormulario();
  const enviado = shallowRef<LoEnviado>({ personas: [], labores: [], formas: new Map() });
  const rechazos = ref<string[]>([]);
  const { fallo, motivo, pideMotivo } = usarFallo();
  watch(dia, () => ((rechazos.value = []), (fallo.value = null)), { deep: true });
  return {
    formulario,
    rechazos,
    fallo,
    motivo,
    pideMotivo,
    erroresDeAltas: erroresEnSusFichas(formulario.errores, enviado),
    repartir(mandado: LoEnviado, errores: Record<string, string>): void {
      enviado.value = mandado;
      rechazos.value = rechazosDelDia(errores, mandado);
      // Si ya se dice campo por campo, no se repite el mensaje general.
      if (rechazos.value.length && fallo.value?.tipo === 'corregir') fallo.value = null;
    },
    olvidar: () => olvidarRechazo({ errores: formulario.errores, rechazos, fallo, motivo, pideMotivo }),
  };
}

interface Envio {
  estado: EstadoDelDia;
  borrador: Borrador;
  resultado: Ref<ResultadoDelDiaGuardado | null>;
  rechazo: ReturnType<typeof usarRechazos>;
}

function anotarFallo({ borrador, rechazo }: Envio, error: unknown, { fecha, cuadrillaId }: Preparado): void {
  const fallo = falloDelEnvio(error);
  rechazo.fallo.value = fallo;
  if (fallo.tipo === 'motivo') rechazo.pideMotivo.value = true;
  if (fallo.tipo !== 'sesion') return;
  recordarElDia({ cuadrillaId, fecha });
  motivoDeSalida.anotar(avisoDeSesionVencida(borrador.guardadoEn?.() ?? null));
}

/** La tira de la semana se entera sin volver a traer la pantalla. */
function marcarEnLaSemana({ pantalla }: EstadoDelDia, fecha: string, diaId: string): void {
  const dia = pantalla.value?.semana.find((d) => d.fecha === fecha);
  if (dia) dia.diaId = diaId;
}

async function entregar(envio: Envio, preparado: Preparado, clave: string): Promise<RespuestaDelDia> {
  try {
    return await mandarAlServidor(preparado, clave);
  } catch (error) {
    anotarFallo(envio, error, preparado);
    throw error;
  }
}

/** Lo que se ve al guardar bien; si hay otro día en la pantalla, ya no es de ella. */
function darPorGuardado(envio: Envio, preparado: Preparado, { diaId, avisos }: RespuestaDelDia): void {
  const { fecha, abierto, sumas } = preparado;
  marcarEnLaSemana(envio.estado, fecha, diaId);
  envio.resultado.value = { fecha, correccion: Boolean(abierto), sumas, avisos: [...preparado.sinMarcar, ...avisos] };
  envio.borrador.darPorGuardado();
}

/** La barra ya dice por qué no se guardó: un aviso flotante encima lo repetiría y seguiría ahí después. */
function dejarSoloLaBarra({ fallo }: ReturnType<typeof usarRechazos>): void {
  if (fallo.value?.tipo !== 'sesion') usarAvisos().cerrarErrores();
}

/** Lo que dijo el intento anterior ya no vale. */
function olvidarElIntento({ fallo }: ReturnType<typeof usarRechazos>): void {
  fallo.value = null;
  usarAvisos().cerrarErrores();
}

/** Una petición con su clave. Si mientras tanto cambió la pantalla, lo que responda ya no es de ella y se descarta. */
function usarGuardadoDelDia(envio: Envio) {
  const { estado, borrador, rechazo } = envio;
  const { errores, enviar } = rechazo.formulario;
  const claves = usarClaveDeEnvio();

  async function mandar(sigue: () => boolean): Promise<void> {
    const preparado = prepararEnvio(estado, rechazo.motivo.value);
    const { contenido, enviado } = preparado;
    olvidarElIntento(rechazo);
    const bien = await enviar(async () => {
      // El mismo contenido lleva la misma clave: un reintento no duplica el día.
      const respuesta = await entregar(envio, preparado, claves.para(contenido));
      claves.olvidar();
      if (sigue()) darPorGuardado(envio, preparado, respuesta);
    });
    if (bien || !sigue()) return;
    rechazo.repartir(enviado, errores.value);
    dejarSoloLaBarra(rechazo);
    borrador.encender();
  }

  return async function guardarElDia(pantalla: unknown): Promise<void> {
    const sigue = () => estado.pantalla.value === pantalla;
    if (!(await sigueConDuplicados(estado.dia.value.personas)) || !sigue()) return;
    await borrador.apagar();
    if (sigue()) await mandar(sigue);
  };
}

/** Lo que falta antes de enviar, incluido el motivo cuando el servidor ya lo pidió. */
function usarImpedimento({ estado, rechazo }: Envio) {
  return computed(() => {
    const falta = queImpideGuardar(
      { dia: estado.dia.value, formas: estado.formas.value },
      estado.pantalla.value?.fecha,
      Boolean(estado.pantalla.value?.siembras?.length),
    );
    const sinMotivo = rechazo.pideMotivo.value && rechazo.motivo.value.trim().length < 10;
    return falta ?? (sinMotivo ? 'Escriba el motivo del cambio (al menos 10 letras).' : null);
  });
}

/** Guardar el día o la corrección: el botón se bloquea y repetir el mismo contenido no duplica. */
export function usarEnvioDelDia(estado: EstadoDelDia, borrador: Borrador) {
  const resultado = ref<ResultadoDelDiaGuardado | null>(null);
  const guardando = ref(false);
  const rechazo = usarRechazos(estado);
  const envio = { estado, borrador, resultado, rechazo };
  const guardarElDia = usarGuardadoDelDia(envio);
  const impide = usarImpedimento(envio);
  watch(estado.pantalla, () => {
    resultado.value = null;
    usarAvisos().cerrarErrores();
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

  const { rechazos, erroresDeAltas, fallo, motivo, pideMotivo } = rechazo;
  return { guardando, impide, resultado, guardar, erroresDeAltas, rechazos, fallo, motivo, pideMotivo };
}
