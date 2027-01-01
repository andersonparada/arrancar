import { ref, watch, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRecetas, type DatosDeReceta, type Receta } from '../../servicios/recetas.api';
import { edicionDe, recetaNueva, type EdicionDeReceta } from './edicion-de-receta';
import { datosDeReceta } from './datos-de-receta';
import { faltaDelPaso, primerPasoIncompleto, TOTAL_DE_PASOS } from './falta-en-la-receta';
import { hoyEnIso } from './fechas';
import { conLoNormalVigente } from './pregunta-de-lo-normal';
import { usarCatalogosDeReceta } from './usar-catalogos-de-receta';

/** Avanzar y retroceder por los cuatro pasos, sin pasar de uno incompleto. */
function usarPasos(edicion: Ref<EdicionDeReceta>) {
  const paso = ref(0);
  const falta = ref<string | null>(null);
  function ir(destino: number): void {
    falta.value = destino > paso.value ? faltaDelPaso(edicion.value, paso.value) : null;
    if (!falta.value) paso.value = Math.max(0, Math.min(TOTAL_DE_PASOS - 1, destino));
  }
  watch(edicion, () => (falta.value = null), { deep: true });
  /** Lleva al primer paso al que le falta algo; `true` si había alguno. */
  function irAlIncompleto(): boolean {
    const incompleto = primerPasoIncompleto(edicion.value);
    if (incompleto === null) return false;
    paso.value = incompleto;
    falta.value = faltaDelPaso(edicion.value, incompleto);
    return true;
  }
  return { paso, falta, ir, irAlIncompleto };
}

/** La primera vez crea la receta; después (también si publicar falló) guarda sobre la misma. */
function usarEscritura(recetaId: string | undefined, informar: (aviso: string) => void) {
  let guardadaComo = recetaId;
  return async function escribir(datos: DatosDeReceta, yPublicar: boolean): Promise<string> {
    const receta: Receta = guardadaComo
      ? await apiRecetas.guardarBorrador(guardadaComo, datos)
      : await apiRecetas.crear(datos);
    guardadaComo = receta.id;
    if (yPublicar) (await apiRecetas.publicar(receta.id, hoyEnIso())).avisos?.forEach(informar);
    return receta.id;
  };
}

/** Trae la receta que se va a editar. */
function usarApertura(recetaId: string | undefined, edicion: Ref<EdicionDeReceta>) {
  const publicada = ref(false);
  const cargando = ref(!!recetaId);
  const { enviar } = usarFormulario();
  async function abrir(id: string): Promise<void> {
    await enviar(async () => {
      const receta = await apiRecetas.obtener(id);
      publicada.value = receta.versiones.some((version) => version.estado === 'publicada');
      edicion.value = edicionDe(receta);
    });
    cargando.value = false;
  }
  if (recetaId) void abrir(recetaId);
  return { publicada, cargando };
}

const mensajeDeGuardado = (yPublicar: boolean, publicada: boolean): string => {
  if (yPublicar) return 'Receta guardada y en uso.';
  return publicada ? 'Cambios guardados. Pulse «Poner en uso» para que rijan.' : 'Receta guardada sin publicar.';
};

/** Al cambiar en qué se anota, lo normal escrito deja de valer. */
function vigilarLoNormal(edicion: Ref<EdicionDeReceta>, catalogos: ReturnType<typeof usarCatalogosDeReceta>): void {
  watch(edicion, (ahora, antes) => {
    const vigente = conLoNormalVigente(antes, ahora, catalogos);
    if (vigente !== ahora) edicion.value = vigente;
  });
}

/** La receta que se edita (o una nueva), sus artículos y cómo se guarda. */
export function usarFormularioDeReceta(recetaId: string | undefined) {
  const edicion = ref<EdicionDeReceta>(recetaNueva());
  const catalogos = usarCatalogosDeReceta();
  const { enviando, errores, enviar } = usarFormulario();
  const pasos = usarPasos(edicion);
  const avisos = usarAvisos();
  const apertura = usarApertura(recetaId, edicion);
  const router = useRouter();
  const escribir = usarEscritura(recetaId, avisos.info);
  vigilarLoNormal(edicion, catalogos);

  /** Guarda el borrador y, si se pidió, lo pone en uso desde hoy. */
  async function guardar(yPublicar: boolean): Promise<void> {
    if (pasos.irAlIncompleto()) return;
    const { nombreDe, unidadBaseDe } = catalogos;
    const datos = () => datosDeReceta(edicion.value, nombreDe, unidadBaseDe);
    let id = '';
    if (!(await enviar(async () => (id = await escribir(datos(), yPublicar))))) return;
    avisos.exito(mensajeDeGuardado(yPublicar, apertura.publicada.value));
    await router.push({ name: 'produccion.recetas.ficha', params: { recetaId: id } });
  }

  return { edicion, catalogos, pasos, ...apertura, enviando, errores, guardar };
}

export type FormularioDeReceta = ReturnType<typeof usarFormularioDeReceta>;
