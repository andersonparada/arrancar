import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiPlantillasDeCheque } from '../../servicios/plantillas-de-cheque.api';
import type { DatosDeVersionNueva } from '../../servicios/tipos-de-plantillas-de-soporte';
import { problemasDeFormato } from '../formatos-de-cheque/edicion-de-formato-de-cheque';
import { datosDeVersion, edicionDeVersion, versionCerrada, type EdicionDeVersion } from './edicion-de-version';

/** Manda la versión; si las medidas no caben en el papel, deja los problemas campo por campo para mostrarlos. */
async function publicar(clave: string, datos: DatosDeVersionNueva, alFallar: (problemas: string[]) => void) {
  try {
    await apiPlantillasDeCheque.publicar(clave, datos);
  } catch (error) {
    if (error instanceof ErrorApi) alFallar(problemasDeFormato(error.detalles));
    throw error;
  }
}

type Estado = { edicion: Ref<EdicionDeVersion>; problemas: Ref<string[]>; errores: Ref<Record<string, string>> };

/** Abrir la ventana con las medidas de la versión vigente. */
function usarApertura({ edicion, problemas, errores }: Estado) {
  const avisos = usarAvisos();
  return async (clave: string, numero: number): Promise<void> => {
    try {
      edicion.value = edicionDeVersion(await apiPlantillasDeCheque.version(clave, numero));
      problemas.value = [];
      errores.value = {};
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo abrir la versión.');
    }
  };
}

/**
 * Publicar una versión nueva de una base: se abre con las medidas de la vigente, soporte las cambia, escribe el motivo y
 * el servidor la rechaza (409) si otra se publicó antes o (400) si las medidas no caben en el papel.
 */
export function usarPublicacionDeVersion(alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeVersion>(versionCerrada());
  const problemas = ref<string[]>([]);
  const abrir = usarApertura({ edicion, problemas, errores });

  async function guardar(): Promise<void> {
    const datos = datosDeVersion(edicion.value);
    if (!datos) return;
    problemas.value = [];
    const alFallar = (lista: string[]): void => {
      problemas.value = lista;
    };
    if (!(await enviar(() => publicar(edicion.value.clave, datos, alFallar)))) return;
    avisos.exito('Versión publicada. Las cuentas la verán al adoptarla.');
    edicion.value.abierta = false;
    await alTerminar();
  }

  const cerrar = (): void => {
    edicion.value.abierta = false;
  };

  return { edicion, enviando, errores, problemas, abrir, guardar, cerrar };
}
