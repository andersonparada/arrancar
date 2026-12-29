import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiFormasConCertificador, type FormaConCertificador } from '../../servicios/formas-con-certificador.api';
import { apiReferenciasDeCajas } from '../../servicios/referencias-de-cajas.api';
import {
  datosDeLaForma,
  edicionCerrada,
  edicionDeFormaConCertificador,
  erroresDeLaForma,
  type EdicionDeFormaConCertificador,
} from './edicion-de-forma-con-certificador';
import { itemsDeCajas, itemsDeUsuarios } from './opciones-de-forma';
import { usarOpcionesDeForma } from './usar-opciones-de-forma';

/** Las conexiones y los establecimientos; sin permiso de verlos quedan vacíos y la ventana lo dice. */
function usarReferencias() {
  return usarCarga(
    async () => ({
      conexiones: await apiFormasConCertificador.conexiones().catch(() => []),
      localidades: await apiReferenciasDeCajas.localidades().catch(() => []),
    }),
    { conexiones: [], localidades: [] },
    'No se pudieron leer las conexiones.',
  ).datos;
}

async function guardarForma(edicion: EdicionDeFormaConCertificador, anterior?: FormaConCertificador) {
  const datos = datosDeLaForma(edicion);
  const forma = edicion.id
    ? await apiFormasConCertificador.actualizar(edicion.id, datos)
    : await apiFormasConCertificador.crear(datos);
  if (edicion.activa !== (anterior?.activa ?? true)) {
    await apiFormasConCertificador.cambiarEstado(forma.id, edicion.activa);
  }
}

const confirmacionDeEliminar = (forma: FormaConCertificador) => ({
  titulo: 'Eliminar forma de venta',
  mensaje: `¿Eliminar la forma "${forma.nombre}"? Si ya tiene ventas no se puede: inactívela.`,
  textoConfirmar: 'Eliminar',
  peligroso: true,
});

function usarGuardado(registros: Ref<FormaConCertificador[]>, cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(edicionCerrada());

  async function guardar(): Promise<void> {
    errores.value = erroresDeLaForma(edicion.value);
    if (Object.keys(errores.value).length > 0) return;
    const anterior = registros.value.find((forma) => forma.id === edicion.value.id);
    const guardada = await enviar(() => guardarForma(edicion.value, anterior));
    // Aun con error se recarga: la forma pudo guardarse y fallar solo su estado.
    await cargar();
    if (!guardada) return;
    avisos.exito('Forma de venta guardada.');
    edicion.value.abierta = false;
  }

  return { edicion, enviando, errores, enviar, guardar };
}

function usarVentana(registros: Ref<FormaConCertificador[]>, cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { edicion, enviando, errores, enviar, guardar } = usarGuardado(registros, cargar);

  function abrir(forma?: FormaConCertificador): void {
    edicion.value = edicionDeFormaConCertificador(forma);
    errores.value = {};
  }

  async function eliminar(forma: FormaConCertificador): Promise<void> {
    if (!(await avisos.confirmar(confirmacionDeEliminar(forma)))) return;
    if (!(await enviar(() => apiFormasConCertificador.eliminar(forma.id)))) return;
    avisos.exito('Forma de venta eliminada.');
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar, eliminar };
}

/** Las casillas que se pueden marcar; `null` si no se pudieron leer. */
function usarCasillas(edicion: Ref<EdicionDeFormaConCertificador>) {
  const sesion = usarSesion();
  const { cajas, usuarios } = usarOpcionesDeForma();
  const cajasParaElegir = computed(() => cajas.value && itemsDeCajas(cajas.value, edicion.value.cajas));
  const usuariosParaElegir = computed(
    () => usuarios.value && itemsDeUsuarios(usuarios.value, sesion.empresa?.id ?? null, edicion.value.usuarios),
  );
  return { cajasParaElegir, usuariosParaElegir };
}

/** Las formas con factura electrónica de la empresa: listarlas, registrarlas, editarlas y eliminarlas. */
export function usarFormasConCertificador() {
  const carga = usarCarga(
    () => apiFormasConCertificador.listar(),
    [] as FormaConCertificador[],
    'No se pudieron cargar las formas con factura electrónica.',
  );
  const { datos: registros, cargando, fallo, cargar } = carga;
  const ventana = usarVentana(registros, cargar);
  const casillas = usarCasillas(ventana.edicion);
  return { registros, cargando, fallo, referencias: usarReferencias(), ...casillas, ...ventana };
}
