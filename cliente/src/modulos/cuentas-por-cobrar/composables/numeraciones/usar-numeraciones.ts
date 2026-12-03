import { computed, onMounted, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCajasParaElegir, type CajaParaElegir } from '../../servicios/cajas-para-elegir.api';
import { apiFormas, type FormaDeVenta } from '../../servicios/formas.api';
import { apiNumeraciones, type Numeracion } from '../../servicios/numeraciones.api';
import { avisoDeSinNumeracion, consecuenciaDeInactivar } from './aviso-de-sin-numeracion';
import { opcionesDeCajas, opcionesDeFormas } from './opciones-de-numeracion';
import { usarAccionesDeNumeracion } from './usar-acciones-de-numeracion';
import { datosDeCambio, datosDeNumeracionNueva, edicionDe, type EdicionDeNumeracion } from './edicion-de-numeracion';

const SIN_NUMERACIONES: Numeracion[] = [];

const guardarNumeracion = (edicion: EdicionDeNumeracion) =>
  edicion.id
    ? apiNumeraciones.actualizar(edicion.id, datosDeCambio(edicion))
    : apiNumeraciones.crear(datosDeNumeracionNueva(edicion));

/** Las opciones de forma y de caja para elegir; lo que no se pueda leer queda vacío y la ventana lo explica. */
function usarOpcionesDeNumeracion() {
  const sesion = usarSesion();
  const formas = ref<FormaDeVenta[]>([]);
  const cajas = ref<CajaParaElegir[] | null>([]);

  onMounted(async () => {
    if (sesion.puede('cuentas-por-cobrar.formas.ver')) formas.value = await apiFormas.listar().catch(() => []);
    cajas.value = sesion.puede('cuentas-por-cobrar.cajas.ver')
      ? await apiCajasParaElegir.listar().catch(() => null)
      : null;
  });

  return {
    opcionesDeForma: computed(() => opcionesDeFormas(formas.value)),
    opcionesDeCaja: computed(() => opcionesDeCajas(cajas.value ?? [])),
    hayCajas: computed(() => cajas.value !== null),
  };
}

/** Al apagar «Activa» de una numeración existente, avisa si se quedaría sin numerar ventas. */
async function confirmarInactivacion(
  edicion: EdicionDeNumeracion,
  registros: Numeracion[],
  avisos: ReturnType<typeof usarAvisos>,
): Promise<boolean> {
  const original = registros.find((registro) => registro.id === edicion.id);
  if (!original || edicion.activa || !original.activa || !avisoDeSinNumeracion(original, registros)) return true;
  return avisos.confirmar({
    titulo: 'Inactivar numeración',
    mensaje: `${original.nombre} (${original.prefijo}). ${consecuenciaDeInactivar(original, registros)}`,
    textoConfirmar: 'Inactivar',
  });
}

/** La ventana de las numeraciones: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeNumeraciones(cargar: () => Promise<void>, registros: Ref<Numeracion[]>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeNumeracion>({ ...edicionDe(), abierta: false });

  function abrir(numeracion?: Numeracion): void {
    edicion.value = edicionDe(numeracion);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNueva = edicion.value.id === null;
    if (!(await confirmarInactivacion(edicion.value, registros.value, avisos))) return;
    if (!(await enviar(() => guardarNumeracion(edicion.value)))) return;
    avisos.exito(esNueva ? 'Numeración registrada.' : 'Numeración actualizada.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Las numeraciones de control: listarlas, registrarlas, editarlas y las acciones que tiene cada una. */
export function usarNumeraciones() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiNumeraciones.listar(), SIN_NUMERACIONES, 'No se pudieron cargar las numeraciones.');

  return {
    registros,
    cargando,
    intercambio: usarIntercambio(apiNumeraciones.intercambio, cargar),
    ...usarOpcionesDeNumeracion(),
    ...usarVentanaDeNumeraciones(cargar, registros),
    ...usarAccionesDeNumeracion(cargar, registros),
  };
}
