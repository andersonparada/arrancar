import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { numeroRequerido } from '@/modulos/core/utilidades/edicion';
import type { InicioContable } from '../servicios/inicio.api';
import { apiMarcos, type MarcosDeLaEmpresa } from '../servicios/marcos.api';
import {
  esEjercicioValido,
  formularioDeMarcoInicial,
  resumenDelCambioDeMarco,
  solicitudDeMarco,
  vigenciasDeMarcos,
  type FormularioDeMarco,
} from './edicion-de-marco';
import { marcarFalloDeCarga } from './marcar-fallo-de-carga';

const SIN_MARCOS: MarcosDeLaEmpresa = { marcos: [], marcoPorOmision: 'niif_pymes' };

/** El ejercicio con el que se abre el formulario: el del inicio de la contabilidad, o el año de hoy. */
const ejercicioSugerido = (inicio: InicioContable | null): number =>
  inicio ? Number(inicio.fecha.slice(0, 4)) : new Date().getFullYear();

/** Trae los marcos y deja el formulario con el ejercicio sugerido y el marco por omisión de la instalación. */
function usarMarcosVigentes(inicio: Ref<InicioContable | null>) {
  const fallo = ref(false);
  const carga = usarCarga(
    marcarFalloDeCarga(() => apiMarcos.listar(), fallo),
    SIN_MARCOS,
    'No se pudo traer el marco contable.',
  );
  const formulario = ref<FormularioDeMarco>(formularioDeMarcoInicial(ejercicioSugerido(null), 'niif_pymes'));
  watch(
    [() => carga.datos.value.marcoPorOmision, inicio],
    () => {
      const porOmision = carga.datos.value.marcoPorOmision;
      formulario.value = formularioDeMarcoInicial(ejercicioSugerido(inicio.value), porOmision);
    },
    { immediate: true },
  );
  return { ...carga, fallo, formulario };
}

/** Cambiar el marco: confirmar con el resumen de lo que va a pasar, enviar y volver a traer lo vigente. */
function usarCambioDeMarco(formulario: Ref<FormularioDeMarco>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Cambiar el marco contable',
      mensaje: resumenDelCambioDeMarco(formulario.value),
      textoConfirmar: 'Cambiar el marco',
    });
    if (!confirmado) return;
    const ejercicio = numeroRequerido(formulario.value.ejercicio);
    if (!(await enviar(() => apiMarcos.cambiar(ejercicio, solicitudDeMarco(formulario.value))))) return;
    avisos.exito(`El marco rige desde el ejercicio ${ejercicio}.`);
    await recargar();
  }

  return { guardar, enviando, errores };
}

/** El marco contable por ejercicio: lo vigente, el formulario y todo lo que pide `PanelDeMarcos`. */
export function usarMarcos(inicio: Ref<InicioContable | null>) {
  const vigentes = usarMarcosVigentes(inicio);
  const { formulario, datos } = vigentes;
  const cambio = usarCambioDeMarco(formulario, vigentes.cargar);

  /** Todo lo que `PanelDeMarcos` pide (menos el formulario, que va en `v-model`). */
  const panel = computed(() => ({
    filas: vigenciasDeMarcos(datos.value.marcos),
    marcoPorOmision: datos.value.marcoPorOmision,
    cargando: vigentes.cargando.value,
    fallo: vigentes.fallo.value,
    enviando: cambio.enviando.value,
    puedeGuardar: esEjercicioValido(numeroRequerido(formulario.value.ejercicio)),
    errores: cambio.errores.value,
  }));

  return { formulario, panel, guardar: cambio.guardar, reintentar: vigentes.cargar };
}
