import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiFormas, type FormaDeVenta } from '../../servicios/formas.api';
import { datosDeForma, datosDeFormaNueva, edicionDe, type EdicionDeForma } from './edicion-de-forma';
import { itemsDeCajas, itemsDeUsuarios } from './opciones-de-forma';
import { usarOpcionesDeForma } from './usar-opciones-de-forma';

const SIN_FORMAS: FormaDeVenta[] = [];

const guardarForma = (edicion: EdicionDeForma) =>
  edicion.id ? apiFormas.actualizar(edicion.id, datosDeForma(edicion)) : apiFormas.crear(datosDeFormaNueva(edicion));

/** La ventana de las formas: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeFormas(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeForma>({ ...edicionDe(), abierta: false });

  function abrir(forma?: FormaDeVenta): void {
    edicion.value = edicionDe(forma);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNueva = edicion.value.id === null;
    if (!(await enviar(() => guardarForma(edicion.value)))) return;
    avisos.exito(esNueva ? 'Forma de venta registrada.' : 'Forma de venta actualizada.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Eliminar una forma, después de confirmarlo: solo si no tiene ventas; si ya se usó, se inactiva. */
function usarEliminacionDeForma(alEliminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(forma: FormaDeVenta): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar forma de venta',
      mensaje: `¿Eliminar la forma "${forma.nombre}" y sus numeraciones sin uso? Esta acción no se puede deshacer. Si ya tiene ventas, mejor inactívela.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiFormas.eliminar(forma.id)))) return;
    avisos.exito('Forma de venta eliminada.');
    await alEliminar();
  }

  return { eliminar };
}

/** Las casillas de cajas y de usuarios que se pueden marcar; `null` si no se pudieron leer. */
function usarCasillasDeForma(edicion: Ref<EdicionDeForma>) {
  const sesion = usarSesion();
  const { cajas, usuarios } = usarOpcionesDeForma();
  const cajasParaElegir = computed(() =>
    cajas.value === null ? null : itemsDeCajas(cajas.value, edicion.value.cajasElegidas),
  );
  const usuariosParaElegir = computed(() =>
    usuarios.value === null
      ? null
      : itemsDeUsuarios(usuarios.value, sesion.empresa?.id ?? null, edicion.value.usuarios),
  );
  return { cajasParaElegir, usuariosParaElegir };
}

/** Las formas de venta de la empresa: listarlas, registrarlas, editarlas y eliminarlas. */
export function usarFormas() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiFormas.listar(), SIN_FORMAS, 'No se pudieron cargar las formas de venta.');
  const ventana = usarVentanaDeFormas(cargar);

  return {
    registros,
    cargando,
    cargar,
    intercambio: usarIntercambio(apiFormas.intercambio, cargar),
    ...usarCasillasDeForma(ventana.edicion),
    ...ventana,
    ...usarEliminacionDeForma(cargar),
  };
}
