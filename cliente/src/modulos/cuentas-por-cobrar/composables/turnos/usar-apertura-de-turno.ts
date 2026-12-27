import { computed, ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiCajas, type Caja } from '../../servicios/cajas.api';
import { apiTurnos } from '../../servicios/turnos.api';
import { accesoParaAbrir, cajasParaAbrir, opcionesDeCajas, resumenDeApertura, revisarFondo } from './edicion-de-turno';

/** Trae las cajas y los turnos abiertos del momento para no ofrecer una caja ocupada. */
function usarCajasParaAbrir() {
  const avisos = usarAvisos();
  const preparando = ref(false);
  const cajas = ref<Caja[]>([]);

  /** @returns `true` si se pudo traer lo necesario para abrir. */
  async function preparar(): Promise<boolean> {
    preparando.value = true;
    try {
      const [todas, abiertos] = await Promise.all([
        apiCajas.listar(),
        apiTurnos.listar({ cajaId: null, estado: 'abierto' }),
      ]);
      cajas.value = cajasParaAbrir(todas, abiertos);
      return true;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las cajas.');
      return false;
    } finally {
      preparando.value = false;
    }
  }
  return { cajas, preparando, preparar };
}

/** Lo que el operador elige y escribe, con la revisión del fondo y la frase de lo que va a pasar. */
function usarDatosDeApertura(cajas: Ref<Caja[]>) {
  const cajaId = ref<string | null>(null);
  const fondo = ref<string | null>('');
  const errorDelFondo = ref<string | undefined>();
  watch(fondo, () => (errorDelFondo.value = undefined));

  const revision = computed(() => revisarFondo(fondo.value));
  const caja = computed(() => cajas.value.find((c) => c.id === cajaId.value) ?? null);
  const resumen = computed(() =>
    caja.value && revision.value.fondo
      ? resumenDeApertura(caja.value.nombre, formatearMonto(revision.value.fondo))
      : null,
  );
  /** Deja la ventana como nueva: con una sola caja disponible, ya elegida. */
  function reiniciar(): void {
    cajaId.value = cajas.value.length === 1 ? (cajas.value[0]?.id ?? null) : null;
    fondo.value = '';
    errorDelFondo.value = undefined;
  }
  return { cajaId, fondo, errorDelFondo, revision, caja, resumen, reiniciar };
}

/** Revisa y envía la apertura; los errores del servidor y los del fondo salen en sus campos. */
function usarEnvioDeApertura(datos: ReturnType<typeof usarDatosDeApertura>, alAbrir: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { caja, revision, errorDelFondo } = datos;

  /** @returns `true` si el turno quedó abierto. */
  async function confirmar(): Promise<boolean> {
    const { fondo, error } = revision.value;
    errorDelFondo.value = error;
    errores.value = {
      ...(caja.value ? {} : { cajaId: 'Elija la caja donde va a abrir el turno.' }),
      ...(error ? { fondoInicial: error } : {}),
    };
    if (!caja.value || !fondo) return false;
    const solicitud = { cajaId: caja.value.id, fondoInicial: fondo };
    if (!(await enviar(() => apiTurnos.abrir(solicitud)))) return false;
    avisos.exito(`Turno abierto en «${caja.value.nombre}» con un fondo de ${formatearMonto(fondo)}.`);
    await alAbrir();
    return true;
  }

  const erroresVisibles = computed(() => ({
    ...errores.value,
    ...(errorDelFondo.value ? { fondoInicial: errorDelFondo.value } : {}),
  }));
  return { enviando, errores, erroresVisibles, confirmar };
}

/** Lo que la ventana lee: lo elegido, el resumen, los errores y las cajas que se ofrecen. */
function leerApertura(datos: ReturnType<typeof usarDatosDeApertura>, envio: ReturnType<typeof usarEnvioDeApertura>) {
  return { cajaId: datos.cajaId, fondo: datos.fondo, resumen: datos.resumen, enviando: envio.enviando };
}

/** Las cajas que se ofrecen como opciones y si hay alguna. */
const ofertaDeCajas = (cajas: Ref<Caja[]>) => ({
  opciones: computed(() => opcionesDeCajas(cajas.value, 'Elija una caja')),
  hayCajas: computed(() => cajas.value.length > 0),
});

/** Qué permisos tiene quien abre: abrir turno y, para elegir la caja, ver las cajas. */
function usarAccesoParaAbrir() {
  const sesion = usarSesion();
  const acceso = computed(() => accesoParaAbrir((permiso) => sesion.puede(permiso)));
  return {
    puedeAbrir: computed(() => acceso.value === 'completo'),
    faltaVerCajas: computed(() => acceso.value === 'sin-ver-cajas'),
  };
}

/**
 * La ventana de abrir turno: elige la caja (si hay una sola, ya viene elegida), escribe el fondo y ve en una frase
 * lo que va a pasar. Responde quien abre; abrir a nombre de otra persona llega con VCJ-3b.
 */
export function usarAperturaDeTurno(alAbrir: () => Promise<void>) {
  const { cajas, preparando, preparar } = usarCajasParaAbrir();
  const datos = usarDatosDeApertura(cajas);
  const envio = usarEnvioDeApertura(datos, alAbrir);
  const abierta = ref(false);

  async function abrir(): Promise<void> {
    if (!(await preparar())) return;
    datos.reiniciar();
    envio.errores.value = {};
    abierta.value = true;
  }

  return {
    ...leerApertura(datos, envio),
    abierta,
    preparando,
    ...usarAccesoParaAbrir(),
    errores: envio.erroresVisibles,
    ...ofertaDeCajas(cajas),
    abrir,
    cerrar: () => (abierta.value = false),
    confirmar: async () => {
      if (await envio.confirmar()) abierta.value = false;
    },
  };
}
