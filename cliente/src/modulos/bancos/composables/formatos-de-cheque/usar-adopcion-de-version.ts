import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiFormatosDeCheque } from '../../servicios/formatos-de-cheque.api';
import type { FormatoDeChequeGuardado, PlantillaDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { consejoParaElRechazo, vistaDeAdopcion, type VistaDeAdopcion } from './adopcion-de-version';

/** Por qué el servidor no dejó adoptar y cómo seguir. */
export interface RechazoDeAdopcion {
  mensaje: string;
  consejo: string | null;
}

type Lectura<T> = { readonly value: T };

/** Trae el formato resuelto y arma lo que cambiaría; avisa si no hay nada que mostrar. */
async function traerLaVista(
  registro: FormatoDeChequeGuardado,
  plantillas: PlantillaDeCheque[],
): Promise<VistaDeAdopcion | null> {
  const detalle = await apiFormatosDeCheque.obtener(registro.id);
  const vista = vistaDeAdopcion(
    detalle,
    plantillas.find((plantilla) => plantilla.clave === registro.base),
  );
  if (!vista) usarAvisos().error('Este formato no se puede comparar: ábralo para corregirlo o actualice la lista.');
  return vista;
}

/** Guarda el rechazo del servidor para mostrarlo dentro de la ventana (el aviso emergente desaparece solo). */
function recordarRechazo(rechazo: Ref<RechazoDeAdopcion | null>, accion: () => Promise<unknown>) {
  return async () => {
    try {
      await accion();
    } catch (error) {
      if (error instanceof ErrorApi)
        rechazo.value = { mensaje: error.message, consejo: consejoParaElRechazo(error.codigo) };
      throw error;
    }
  };
}

/**
 * «Ver y adoptar»: abre la comparación (el formato de hoy y cómo quedaría con la versión nueva de la plantilla, con los
 * mismos ajustes de la cuenta) y, si el operador confirma, adopta. Adoptar deja el formato y las chequeras que lo
 * ajustan sin probar: la ventana lo dice antes.
 */
export function usarAdopcionDeVersion(plantillas: Lectura<PlantillaDeCheque[]>, alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const vista = ref<VistaDeAdopcion | null>(null);
  const rechazo = ref<RechazoDeAdopcion | null>(null);

  async function abrir(registro: FormatoDeChequeGuardado): Promise<void> {
    rechazo.value = null;
    try {
      vista.value = await traerLaVista(registro, plantillas.value);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo abrir el formato.');
    }
  }

  async function adoptar(): Promise<void> {
    const actual = vista.value;
    if (!actual) return;
    const llamar = recordarRechazo(rechazo, () => apiFormatosDeCheque.adoptar(actual.registro.id, actual.version));
    if (!(await enviar(llamar))) return;
    avisos.exito(`Versión ${actual.version} adoptada: haga la prueba de alineación antes de imprimir cheques reales.`);
    vista.value = null;
    await alTerminar();
  }

  return { vista, rechazo, enviando, abrir, adoptar, cerrar: () => (vista.value = null) };
}
