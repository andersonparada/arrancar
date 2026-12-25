import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCargaInicialDeCultivos as api, type CargaDePlantacion } from '../../servicios/carga-inicial.api';
import type { Plantacion } from '../../servicios/plantaciones.api';
import { EDICION_DE_LIGADURA_CERRADA, faltaParaLigar, type EdicionDeLigadura } from './edicion-de-ligadura';

interface Contexto {
  plantacion: Readonly<Ref<Plantacion | null>>;
  lectura: Readonly<Ref<CargaDePlantacion | null>>;
  recargar: () => Promise<void>;
}

/** Ligar la plantación al activo que ya existía. */
function usarLigado({ plantacion, lectura, recargar }: Contexto) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeLigadura>({ ...EDICION_DE_LIGADURA_CERRADA });

  function abrir(): void {
    errores.value = {};
    edicion.value = { ...EDICION_DE_LIGADURA_CERRADA, abierta: true };
  }

  async function guardar(): Promise<void> {
    if (!plantacion.value) return;
    const { id, codigo, fechaDeSiembra } = plantacion.value;
    const fechaDeInicio = lectura.value?.fechaDeInicio ?? null;
    const falta = faltaParaLigar(edicion.value, { fechaDeInicio, fechaDeSiembra });
    if (falta) return void (errores.value = { general: falta });
    const { activoId, fecha } = edicion.value;
    const datos = { activoFijoId: activoId ?? '', fechaDeInicioDeProduccion: fecha };
    if (!(await enviar(() => api.ligarActivo(id, datos)))) return;
    avisos.exito(`«${codigo}» quedó en producción, ligada a su activo.`);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Deshacer la ligadura, con su motivo. */
function usarDesligado({ plantacion, recargar }: Contexto) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref({ abierta: false, motivo: '' });

  function abrir(): void {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '' };
  }

  async function guardar(): Promise<void> {
    if (!plantacion.value) return;
    const { id, codigo } = plantacion.value;
    if (!(await enviar(() => api.desligarActivo(id, edicion.value.motivo.trim())))) return;
    avisos.exito(`«${codigo}» volvió a estar en formación.`);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/**
 * Lo que la ficha de una plantación ofrece de la carga inicial. Es de Activos fijos: sin ese módulo o sin el permiso de
 * iniciar producción no se pregunta. Lo que se puede hacer lo dice el servidor.
 */
export function usarLigadura(entrada: {
  plantacionId: string;
  plantacion: Readonly<Ref<Plantacion | null>>;
  recargar: () => Promise<void>;
}) {
  const sesion = usarSesion();
  if (!sesion.moduloActivo('activos-fijos') || !sesion.puede('cultivos.plantaciones.iniciar-produccion')) return null;
  const { datos, cargar } = usarCarga<CargaDePlantacion | null>(
    () => api.deLaPlantacion(entrada.plantacionId),
    null,
    'No se pudo revisar la carga inicial de la plantación.',
  );
  const recargar = async () => void (await Promise.all([cargar(), entrada.recargar()]));
  const contexto = { plantacion: entrada.plantacion, lectura: datos, recargar };
  return {
    lectura: datos,
    ligada: computed(() => datos.value?.ligada ?? false),
    refrescar: cargar,
    ligado: usarLigado(contexto),
    desligado: usarDesligado(contexto),
  };
}

export type Ligadura = NonNullable<ReturnType<typeof usarLigadura>>;
