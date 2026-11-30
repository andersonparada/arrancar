import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRentas, type CuotaDeLaLista } from '../../servicios/rentas.api';
import { mensajeDeDesmarcar, nombreDelContrato } from './edicion-de-rentas';

/** La ventana que pide lo que falta para marcar u omitir una cuota: cuál, y la referencia o el motivo. */
export interface CuotaEnCurso {
  cuota: CuotaDeLaLista | null;
  texto: string;
}

const SIN_CUOTA: CuotaEnCurso = { cuota: null, texto: '' };

/** Marcar una cuota como documentada, con su referencia opcional. */
function usarMarca(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const marca = ref<CuotaEnCurso>({ ...SIN_CUOTA });

  async function guardar(): Promise<void> {
    const { cuota, texto } = marca.value;
    if (!cuota) return;
    if (!(await enviar(() => apiRentas.marcar(cuota.id, texto.trim() || null)))) return;
    avisos.exito(`Cuota ${cuota.numero} del contrato ${nombreDelContrato(cuota)} documentada.`);
    marca.value = { ...SIN_CUOTA };
    await recargar();
  }

  return {
    marca,
    marcando: enviando,
    erroresDeMarca: errores,
    pedirMarca: (cuota: CuotaDeLaLista) => {
      marca.value = { cuota, texto: '' };
      errores.value = {};
    },
    cerrarMarca: () => (marca.value = { ...SIN_CUOTA }),
    guardarMarca: guardar,
  };
}

/** Omitir una cuota con el motivo, que es obligatorio. */
function usarOmision(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const omision = ref<CuotaEnCurso>({ ...SIN_CUOTA });

  async function guardar(): Promise<void> {
    const { cuota, texto } = omision.value;
    if (!cuota) return;
    if (!(await enviar(() => apiRentas.omitir(cuota.id, texto.trim())))) return;
    avisos.exito(`Cuota ${cuota.numero} del contrato ${nombreDelContrato(cuota)} omitida.`);
    omision.value = { ...SIN_CUOTA };
    await recargar();
  }

  return {
    omision,
    omitiendo: enviando,
    erroresDeOmision: errores,
    pedirOmision: (cuota: CuotaDeLaLista) => {
      omision.value = { cuota, texto: '' };
      errores.value = {};
    },
    cerrarOmision: () => (omision.value = { ...SIN_CUOTA }),
    guardarOmision: guardar,
  };
}

/** Devolver a pendiente una cuota marcada, previa confirmación con lo que se pierde. */
function usarDesmarca(recargar: () => Promise<void>) {
  const avisos = usarAvisos();

  async function desmarcar(cuota: CuotaDeLaLista): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Devolver a pendiente',
      mensaje: mensajeDeDesmarcar(cuota),
      textoConfirmar: 'Devolver a pendiente',
    });
    if (!confirmado) return;
    try {
      await apiRentas.desmarcar(cuota.id);
      avisos.exito(`Cuota ${cuota.numero} del contrato ${nombreDelContrato(cuota)} otra vez pendiente.`);
      await recargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo devolver la cuota a pendiente.');
    }
  }

  return { desmarcar };
}

/** Las tres acciones sobre una cuota (marcar, omitir, desmarcar); al terminar vuelven a leer la lista. */
export function usarAccionesDeCuotas(recargar: () => Promise<void>) {
  return { ...usarMarca(recargar), ...usarOmision(recargar), ...usarDesmarca(recargar) };
}
