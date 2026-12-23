import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { crearErrores } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiLabores } from '../../servicios/labores.api';
import type { AvisoDePrecio } from '../../servicios/labores.tipos';
import * as precio from './edicion-de-precio';
import { FORMATOS, hoyEnIso } from './formatos';

/** Las fincas se piden una vez, al abrir; sin permiso de verlas solo se pone el precio de todas. */
function usarFincas() {
  const puede = usarSesion().puede('empresas.localidades.ver');
  const localidades = ref<{ id: string; nombre: string; activo: boolean }[]>([]);

  async function cargar(): Promise<void> {
    if (!puede || localidades.value.length > 0) return;
    localidades.value = await apiLabores.localidades().catch(() => []);
  }

  return { localidades, cargar };
}

function usarEstado() {
  const edicion = ref<precio.EdicionDePrecio | null>(null);
  const errores = crearErrores();
  /** El rechazo del servidor, tal cual: queda en la ventana porque explica cómo seguir. */
  const mensaje = ref<string | null>(null);
  const pideMotivo = ref(false);
  /** Lo que el servidor advierte del precio ya guardado. */
  const avisosDelServidor = ref<AvisoDePrecio[]>([]);
  const enviando = ref(false);

  function limpiar(nueva: precio.EdicionDePrecio | null): void {
    edicion.value = nueva;
    errores.value = {};
    mensaje.value = null;
    pideMotivo.value = false;
    avisosDelServidor.value = [];
  }

  function fallar(error: unknown): void {
    if (error instanceof ErrorApi && error.erroresCampos.length > 0) {
      errores.value = Object.fromEntries(error.erroresCampos.map((e) => [e.campo, e.mensaje]));
      return;
    }
    mensaje.value = error instanceof Error ? error.message : 'No se pudo guardar el precio.';
    if (error instanceof ErrorApi && error.codigo === precio.FALTA_EL_MOTIVO) pideMotivo.value = true;
  }

  return { edicion, errores, mensaje, pideMotivo, avisosDelServidor, enviando, limpiar, fallar };
}

/** Guarda el precio; si el servidor advierte algo, la ventana se queda para que se lea. */
function usarGuardado(estado: ReturnType<typeof usarEstado>, alGuardar: () => Promise<unknown>) {
  return async (): Promise<void> => {
    const edicion = estado.edicion.value;
    if (!edicion || estado.enviando.value) return;
    estado.enviando.value = true;
    estado.errores.value = {};
    estado.mensaje.value = null;
    try {
      const { avisos } = await apiLabores.ponerPrecio(precio.datosDePrecio(edicion, estado.pideMotivo.value));
      if (avisos.length > 0) estado.avisosDelServidor.value = avisos;
      else estado.limpiar(null);
      usarAvisos().exito('Precio guardado.');
      await alGuardar();
    } catch (error) {
      estado.fallar(error);
    } finally {
      estado.enviando.value = false;
    }
  };
}

/** La ventana «Poner precio»; `alGuardar` vuelve a traer lo que muestra la pantalla. */
export function usarVentanaDePrecio(alGuardar: () => Promise<unknown>) {
  const estado = usarEstado();
  const fincas = usarFincas();
  const opciones = computed(() => precio.opcionesDeFinca(fincas.localidades.value));
  const resumen = computed(() => {
    const edicion = estado.edicion.value;
    if (!edicion) return null;
    const finca = fincas.localidades.value.find((l) => l.id === edicion.localidadId);
    return precio.resumenDelPrecio(edicion, finca?.nombre ?? null, FORMATOS);
  });

  async function abrir(datos: Omit<precio.PrecioAPoner, 'hoy'>): Promise<void> {
    estado.limpiar(precio.edicionDePrecio({ ...datos, hoy: hoyEnIso() }));
    await fincas.cargar();
  }

  const guardar = usarGuardado(estado, alGuardar);
  return { ...estado, opciones, resumen, abrir, guardar, cerrar: () => estado.limpiar(null) };
}

export type VentanaDePrecioEnUso = ReturnType<typeof usarVentanaDePrecio>;
