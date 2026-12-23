import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCuadrillas, type Cuadrilla } from '../../servicios/cuadrillas.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import {
  cuadrillaNueva,
  datosDeCuadrilla,
  edicionDeCuadrilla,
  motivosMientrasSeLlena,
  pideTarifaDesde,
  type EdicionDeCuadrilla,
} from './edicion-de-cuadrilla';
import { usarListasDeCuadrilla } from './usar-listas-de-cuadrilla';

const textoDeTarifas = (cambiadas: number): string =>
  cambiadas === 0
    ? 'Cuadrilla actualizada.'
    : `Cuadrilla actualizada. ${cambiadas} jornada(s) recibieron la tarifa nueva (solo las de las localidades que usted ve).`;

/** Guarda lo escrito y reparte los errores del servidor por campo. */
function usarGuardado(edicion: Ref<EdicionDeCuadrilla>, cuadrillaId: string | null) {
  const avisos = usarAvisos();
  const verMontos = usarSesion().puede('planilla.montos.ver');
  const { enviando, errores, enviar } = usarFormulario();

  async function mandar(): Promise<{ id: string; mensaje: string }> {
    const datos = datosDeCuadrilla(edicion.value, verMontos);
    if (!cuadrillaId) return { id: (await apiCuadrillas.crear(datos)).id, mensaje: 'Cuadrilla registrada.' };
    const { cuadrilla, jornadasConTarifaNueva } = await apiCuadrillas.actualizar(cuadrillaId, datos);
    return { id: cuadrilla.id, mensaje: textoDeTarifas(jornadasConTarifaNueva) };
  }

  /** @returns El id de la cuadrilla guardada, o `null` si el servidor no la aceptó. */
  async function guardar(): Promise<string | null> {
    let guardada: string | null = null;
    await enviar(async () => {
      const { id, mensaje } = await mandar();
      guardada = id;
      avisos.exito(mensaje);
    });
    return guardada;
  }

  return { enviando, errores, guardar, verMontos };
}

/** Trae la cuadrilla que se edita y la pone en el formulario. */
function usarCuadrillaCargada(cuadrillaId: string | null, edicion: Ref<EdicionDeCuadrilla>) {
  const guardada = ref<Cuadrilla | null>(null);
  const { cargando, fallo } = usarCarga(
    async () => {
      if (!cuadrillaId) return null;
      guardada.value = await apiCuadrillas.obtener(cuadrillaId);
      edicion.value = edicionDeCuadrilla(guardada.value);
      return guardada.value;
    },
    null,
    'No se pudo cargar la cuadrilla.',
  );
  return { guardada, cargando, fallo };
}

/** Registrar o editar una cuadrilla en página completa; sin id es nueva. */
export function usarFormularioDeCuadrilla(cuadrillaId: string | null) {
  const edicion = ref<EdicionDeCuadrilla>(cuadrillaNueva(fechaDeHoy()));
  const { guardada, cargando, fallo } = usarCuadrillaCargada(cuadrillaId, edicion);
  const listas = usarListasDeCuadrilla();
  const encargadoObligatorio = usarSesion().config('planilla.cuadrillas.encargado_obligatorio', false);

  return {
    ...usarGuardado(edicion, cuadrillaId),
    edicion,
    listas,
    encargadoObligatorio,
    cargando: computed(() => cargando.value || listas.cargando.value),
    fallo,
    motivos: computed(() => motivosMientrasSeLlena(edicion.value)),
    pideDesde: computed(() => pideTarifaDesde(edicion.value, guardada.value)),
  };
}
