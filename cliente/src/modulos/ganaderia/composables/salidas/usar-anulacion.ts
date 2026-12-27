import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';

/** Lo que se dice al anular sin motivo: igual en compras, ventas, bajas y traslados. */
export const erroresSinMotivo = (motivo: string): Record<string, string> | null =>
  motivo.trim() ? null : { motivo: 'Escriba por qué se anula (hasta 300 letras).' };

/** La ventana de anular: el registro que se anula y el motivo que el operador escribe. */
export interface EdicionDeAnulacion<T> {
  abierta: boolean;
  registro: T | null;
  motivo: string;
}

/** Qué hace cada pantalla al anular: la llamada al servidor, el aviso de éxito y la recarga. */
export interface OpcionesDeAnulacion<T> {
  anular: (registro: T, motivo: string) => Promise<unknown>;
  exito: (registro: T) => string;
  despues: () => Promise<void>;
}

/** Anular una compra, una venta o una baja: pide el motivo, avisa del resultado y recarga. */
export function usarAnulacion<T>({ anular, exito, despues }: OpcionesDeAnulacion<T>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref({ abierta: false, registro: null, motivo: '' }) as Ref<EdicionDeAnulacion<T>>;

  function abrir(registro: T): void {
    edicion.value = { abierta: true, registro, motivo: '' };
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const { registro, motivo } = edicion.value;
    if (!registro) return;
    const falta = erroresSinMotivo(motivo);
    if (falta) return void (errores.value = falta);
    if (!(await enviar(() => anular(registro, motivo.trim())))) return;
    usarAvisos().exito(exito(registro));
    edicion.value.abierta = false;
    await despues();
  }

  return { edicion, enviando, errores, abrir, guardar };
}
