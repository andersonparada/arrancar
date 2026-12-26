import { computed, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiPagos } from '../../servicios/pagos.api';
import type { AvisoDePago, Pago } from '../../servicios/pagos.tipos';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import { usarClaveDeIntento } from './clave-de-intento';
import {
  correccionCerrada,
  correccionDe,
  datosDeCorreccion,
  problemasDeCorreccion,
  type EdicionDeCorreccion,
  type RespuestaAlAnular,
} from './correccion-de-pago';
import { conAyudaDeLoGuardado, puedePagarConLoGuardado } from './dinero-guardado';
import { usarPermisosDePagos } from './usar-permisos-de-pagos';

/** Los avisos de una corrección, para la ficha que se abre después (la del pago que queda vigente). */
const avisosPendientes = new Map<string, AvisoDePago[]>();

function tomarAvisos(pagoId: string): AvisoDePago[] {
  const avisos = avisosPendientes.get(pagoId) ?? [];
  avisosPendientes.delete(pagoId);
  return avisos;
}

/** La ventana «Corregir el pago»: al guardar, abre la ficha del pago que queda vigente. */
function usarVentanaDeCorreccion(pagoId: string, alTerminar: () => Promise<void>) {
  const router = useRouter();
  const claves = usarClaveDeIntento();
  return usarAccionConVentana({
    cerrada: correccionCerrada,
    validar: (edicion) => problemasDeCorreccion(edicion, fechaDeHoy()),
    enviar: (edicion) =>
      conAyudaDeLoGuardado(
        () => apiPagos.corregir(pagoId, datosDeCorreccion(edicion, claves.para(edicion))),
        'correccion',
      ),
    exito: () => 'Pago corregido.',
    alTerminar: async (vigente) => {
      avisosPendientes.set(vigente.id, vigente.avisos);
      if (vigente.id === pagoId) await alTerminar();
      else await router.replace({ name: 'planilla.pagos.ficha', params: { pagoId: vigente.id } });
    },
  });
}

interface Contexto {
  pago: Ref<Pago | null>;
  /** Abre la ventana de anular. */
  anular: () => void;
  alTerminar: () => Promise<void>;
}

/** Qué hace «Anular» y qué pasa con cada respuesta. */
function preguntasAlAnular(estado: {
  pago: Ref<Pago | null>;
  anular: () => void;
  corregir: (edicion: EdicionDeCorreccion) => void;
  pregunta: Ref<boolean>;
  respuesta: Ref<RespuestaAlAnular | null>;
}) {
  const { pago, anular, corregir, pregunta, respuesta } = estado;
  return {
    alAnular(): void {
      respuesta.value = null;
      if (pago.value?.salioDelDineroGuardado) pregunta.value = true;
      else anular();
    },
    responder(elegida: RespuestaAlAnular): void {
      respuesta.value = elegida;
      if (elegida === 'una_persona') return;
      pregunta.value = false;
      if (elegida === 'corregir') corregir(correccionDe(pago.value!));
      else anular();
    },
    cerrarPregunta: () => (pregunta.value = false),
  };
}

/**
 * Al anular un pago hecho con lo guardado se pregunta primero «¿El dinero sí se entregó?». Los demás se anulan como
 * siempre. Corregir pide además pagar y registrar lo que sale del dinero guardado.
 */
export function usarCorreccionDePago(pagoId: string, { pago, anular, alTerminar }: Contexto) {
  const pregunta = ref(false);
  const respuesta = ref<RespuestaAlAnular | null>(null);
  const avisos = ref(tomarAvisos(pagoId));
  const permisos = usarPermisosDePagos();
  const puede = permisos.pagar && permisos.anular && permisos.verMontos && puedePagarConLoGuardado(usarSesion());
  const ventana = usarVentanaDeCorreccion(pagoId, async () => {
    avisos.value = tomarAvisos(pagoId);
    await alTerminar();
  });

  const preguntas = preguntasAlAnular({ pago, anular, pregunta, respuesta, corregir: ventana.abrir });
  return {
    pregunta,
    respuesta,
    puede,
    avisos,
    ventana,
    ...preguntas,
    pagaDeNuevo: computed(() => respuesta.value === 'otro_dinero'),
  };
}
