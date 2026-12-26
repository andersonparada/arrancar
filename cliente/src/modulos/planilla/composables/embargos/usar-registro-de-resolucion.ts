import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEmbargos, type ResolucionConTerminacion } from '../../servicios/embargos.api';
import { TEXTOS_DE_TERMINACION } from './avisos-de-la-orden';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import {
  datosDeResolucion,
  erroresDeResolucion,
  resolucionVacia,
  resumenDeLaResolucion,
  type EdicionDeResolucion,
} from './edicion-de-resolucion';
import { edicionRepetida } from './repetir-resolucion';
import type { Resolucion, TipoDeResolucion } from '../../servicios/embargos.tipos';
import type { VentanaDeLaOrden } from './usar-resoluciones';

export interface PartesDeLaOrden {
  ventana: Ref<VentanaDeLaOrden>;
  despues: () => Promise<void>;
}

/** Registrar además puede llevar a terminar la orden en el mismo paso. */
export interface PartesDelRegistro extends PartesDeLaOrden {
  /** `null` para quien no puede terminar descuentos. */
  terminar: ((resolucion: ResolucionConTerminacion) => void) | null;
}

/** Si la resolución ya manda dejar de retener, ofrece terminar la orden ahí mismo. */
async function ofrecerTerminar(
  avisos: ReturnType<typeof usarAvisos>,
  resolucion: ResolucionConTerminacion,
  terminar: PartesDelRegistro['terminar'],
): Promise<void> {
  if (!resolucion.terminacion || !terminar) return;
  const { aviso, boton } = TEXTOS_DE_TERMINACION[resolucion.terminacion];
  const opciones = { titulo: '¿Terminar la orden ahora?', mensaje: aviso, textoConfirmar: boton };
  if (await avisos.confirmar(opciones)) terminar(resolucion);
}

/** Revisa, confirma y registra; después refresca lo que se ve y, si procede, ofrece terminar la orden. */
function usarGuardado({ ventana, despues, terminar }: PartesDelRegistro, edicion: Ref<EdicionDeResolucion | null>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function alRegistrar(registrada: ResolucionConTerminacion): Promise<void> {
    avisos.exito('Resolución registrada.');
    edicion.value = null;
    await despues();
    await ofrecerTerminar(avisos, registrada, terminar);
  }

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    const id = ventana.value.descuento?.id;
    if (!actual || !id) return;
    errores.value = erroresDeResolucion(actual, fechaDeHoy());
    if (Object.keys(errores.value).length) return avisos.error('Revise los campos marcados.');
    const mensaje = resumenDeLaResolucion(actual);
    if (!(await avisos.confirmar({ titulo: 'Registrar resolución', mensaje }))) return;
    let registrada: ResolucionConTerminacion | undefined;
    const registrar = async () => (registrada = await apiEmbargos.registrarResolucion(id, datosDeResolucion(actual)));
    if (await enviar(registrar)) await alRegistrar(registrada!);
  }

  return { enviando, errores, guardar };
}

/** El formulario de una resolución nueva; `null` mientras no se está registrando. */
export function usarRegistroDeResolucion(partes: PartesDelRegistro) {
  const edicion = ref<EdicionDeResolucion | null>(null);
  const { enviando, errores, guardar } = usarGuardado(partes, edicion);
  const abrirCon = (nueva: EdicionDeResolucion) => {
    errores.value = {};
    edicion.value = nueva;
  };
  /** Con `tipo`, el formulario ya sale con lo que dice la resolución. */
  const empezar = (tipo: TipoDeResolucion | null = null) => abrirCon({ ...resolucionVacia(fechaDeHoy()), tipo });
  const repetir = (resolucion: Resolucion) => abrirCon(edicionRepetida(resolucion, fechaDeHoy()));
  const cancelar = () => (edicion.value = null);
  return { edicion, enviando, errores, empezar, repetir, cancelar, guardar };
}
