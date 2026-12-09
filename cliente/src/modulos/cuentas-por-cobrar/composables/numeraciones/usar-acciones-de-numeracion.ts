import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiNumeraciones, type Numeracion } from '../../servicios/numeraciones.api';
import { avisoDeSinNumeracion, consecuenciaDeInactivar } from './aviso-de-sin-numeracion';
import {
  datosAlternandoActiva,
  datosDeReemplazo,
  numeroEscrito,
  numeroInicialDe,
  numeroInicialVacio,
  reemplazoDe,
  reemplazoVacio,
  type EdicionDeNumeroInicial,
  type EdicionDeReemplazo,
} from './edicion-de-numeracion';

/** Reemplazar: otro prefijo para lo que sigue; la numeración vieja queda inactiva y lo ya impreso no cambia. */
function usarReemplazo(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const reemplazo = ref<EdicionDeReemplazo>(reemplazoVacio());

  const abrirReemplazo = (numeracion: Numeracion): void => {
    reemplazo.value = reemplazoDe(numeracion);
    errores.value = {};
  };

  async function guardarReemplazo(): Promise<void> {
    const { numeracion } = reemplazo.value;
    if (
      !numeracion ||
      !(await enviar(() => apiNumeraciones.reemplazar(numeracion.id, datosDeReemplazo(reemplazo.value))))
    )
      return;
    avisos.exito(
      `Numeración reemplazada: lo que siga se numerará con ${reemplazo.value.prefijo.trim().toUpperCase()}.`,
    );
    reemplazo.value = reemplazoVacio();
    await cargar();
  }

  return { reemplazo, enviandoReemplazo: enviando, erroresDeReemplazo: errores, abrirReemplazo, guardarReemplazo };
}

/** «Empezar en…»: con qué número sigue la numeración, solo antes de su primer documento y solo hacia arriba. */
function usarNumeroInicial(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const inicial = ref<EdicionDeNumeroInicial>(numeroInicialVacio());

  const abrirNumeroInicial = (numeracion: Numeracion): void => {
    inicial.value = numeroInicialDe(numeracion);
    errores.value = {};
  };

  async function guardarNumeroInicial(): Promise<void> {
    const { numeracion } = inicial.value;
    if (
      !numeracion ||
      !(await enviar(() => apiNumeraciones.fijarNumeroInicial(numeracion.id, numeroEscrito(inicial.value))))
    )
      return;
    avisos.exito(`La numeración seguirá con el número ${inicial.value.numero.trim()}.`);
    inicial.value = numeroInicialVacio();
    await cargar();
  }

  return { inicial, enviandoInicial: enviando, erroresDeInicial: errores, abrirNumeroInicial, guardarNumeroInicial };
}

/** Inactivar o reactivar, con la confirmación que dice lo que va a pasar. */
function usarInactivacion(cargar: () => Promise<void>, registros: Ref<Numeracion[]>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function alternarActiva(numeracion: Numeracion): Promise<void> {
    const activar = !numeracion.activa;
    const consecuencia = activar
      ? 'Volverá a ofrecerse para numerar documentos nuevos.'
      : consecuenciaDeInactivar(numeracion, registros.value);
    const confirmado = await avisos.confirmar({
      titulo: activar ? 'Reactivar numeración' : 'Inactivar numeración',
      mensaje: `${numeracion.nombre} (${numeracion.prefijo}). ${consecuencia}`,
      textoConfirmar: activar ? 'Reactivar' : 'Inactivar',
    });
    if (
      !confirmado ||
      !(await enviar(() => apiNumeraciones.actualizar(numeracion.id, datosAlternandoActiva(numeracion))))
    )
      return;
    avisos.exito(activar ? 'Numeración reactivada.' : 'Numeración inactivada.');
    await cargar();
  }

  return { alternarActiva };
}

/** Eliminar una numeración, después de confirmarlo: solo si todavía no tiene documentos. */
function usarEliminacion(cargar: () => Promise<void>, registros: Ref<Numeracion[]>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(numeracion: Numeracion): Promise<void> {
    const aviso = avisoDeSinNumeracion(numeracion, registros.value);
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar numeración',
      mensaje: `¿Eliminar "${numeracion.nombre}" (${numeracion.prefijo})? Solo se puede si todavía no tiene documentos. Esta acción no se puede deshacer.${aviso ? ` ${aviso}` : ''}`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiNumeraciones.eliminar(numeracion.id)))) return;
    avisos.exito('Numeración eliminada.');
    await cargar();
  }

  return { eliminar };
}

/** Las acciones de una numeración fuera de la ventana de edición. */
export function usarAccionesDeNumeracion(cargar: () => Promise<void>, registros: Ref<Numeracion[]>) {
  return {
    ...usarReemplazo(cargar),
    ...usarNumeroInicial(cargar),
    ...usarInactivacion(cargar, registros),
    ...usarEliminacion(cargar, registros),
  };
}
