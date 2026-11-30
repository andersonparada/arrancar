import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiImpresiones, type FoliosDelLibro } from '../servicios/impresiones.api';
import {
  datosDeHabilitacion,
  formularioDeHabilitacion,
  habilitacionIncompleta,
  type FormularioDeHabilitacion,
} from './edicion-de-impresion';

const VACIO: FormularioDeHabilitacion = { resolucion: '', folioDesde: '', folioHasta: '', ultimoFolio: '0' };

type Enviar = ReturnType<typeof usarFormulario>['enviar'];

/** Pide confirmar y quita la habilitación; devuelve si quedó quitada. */
async function quitarHabilitacion(actual: FoliosDelLibro, enviar: Enviar): Promise<boolean> {
  const confirmado = await usarAvisos().confirmar({
    titulo: 'Quitar la habilitación',
    mensaje: `Se quita la resolución y el rango de folios del ${actual.nombreDelLibro}. Mientras no la registre de nuevo, no se revisará que los folios alcancen.`,
    textoConfirmar: 'Quitar',
    peligroso: true,
  });
  return confirmado && (await enviar(() => apiImpresiones.habilitar(actual.libro, { habilitacion: null })));
}

/** Manda la habilitación escrita; devuelve si quedó registrada. */
async function registrarHabilitacion(actual: FoliosDelLibro, f: FormularioDeHabilitacion, enviar: Enviar) {
  if (habilitacionIncompleta(f)) return false;
  const datos = datosDeHabilitacion(f, actual);
  return enviar(() => apiImpresiones.habilitar(actual.libro, datos));
}

/** Registrar, cambiar o quitar la habilitación de las hojas de un libro. */
export function usarHabilitacionDeFolios(recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const libro = ref<FoliosDelLibro | null>(null);
  const formulario = ref<FormularioDeHabilitacion>({ ...VACIO });
  const abrir = (folios: FoliosDelLibro): void => {
    errores.value = {};
    formulario.value = formularioDeHabilitacion(folios);
    libro.value = folios;
  };

  const terminar = async (exito: string): Promise<void> => {
    libro.value = null;
    usarAvisos().exito(exito);
    await recargar();
  };

  async function guardar(): Promise<void> {
    const actual = libro.value;
    if (actual && (await registrarHabilitacion(actual, formulario.value, enviar))) {
      await terminar(`Quedó registrada la habilitación del ${actual.nombreDelLibro}.`);
    }
  }

  async function quitar(): Promise<void> {
    if (libro.value && (await quitarHabilitacion(libro.value, enviar))) await terminar('Se quitó la habilitación.');
  }

  return { libro, formulario, enviando, errores, abrir, guardar, quitar, cerrar: () => (libro.value = null) };
}
