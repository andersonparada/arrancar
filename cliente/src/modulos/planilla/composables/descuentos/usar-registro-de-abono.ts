import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDescuentos, type AbonoConAdvertencias } from '../../servicios/descuentos.api';
import { abonoNuevo, datosDelAbono, erroresDeAbono, resumenDelAbono, type EdicionDeAbono } from './abono-de-descuento';

interface Datos {
  edicion: Ref<EdicionDeAbono>;
  alTerminar: (respuesta: AbonoConAdvertencias | undefined, exito: string) => Promise<void>;
}

const EXITO = 'Abono registrado. Ya puede imprimir la constancia para que firme quien recibió.';

/** Registrar un abono en efectivo: se revisa, se confirma con el resumen del saldo y se envía. */
export function usarRegistroDeAbono({ edicion, alTerminar }: Datos) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();

  async function confirmado(actual: EdicionDeAbono): Promise<boolean> {
    const mensaje = resumenDelAbono(actual);
    return avisos.confirmar({ titulo: 'Confirmar el abono', mensaje, textoConfirmar: 'Registrar abono' });
  }

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    formulario.errores.value = erroresDeAbono(actual);
    if (Object.keys(formulario.errores.value).length || !actual.descuento) return;
    if (!(await confirmado(actual))) return;
    let respuesta: AbonoConAdvertencias | undefined;
    const id = actual.descuento.id;
    const llamada = async () => (respuesta = await apiDescuentos.abonar(id, datosDelAbono(actual)));
    if (!(await formulario.enviar(llamada))) return;
    await alTerminar(respuesta, EXITO);
    if (edicion.value.descuento) edicion.value = abonoNuevo(edicion.value.descuento, actual.persona);
  }
  return { formulario, guardar };
}
