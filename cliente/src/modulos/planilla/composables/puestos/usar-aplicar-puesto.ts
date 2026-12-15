import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPuestos, type DatosDeAplicacion, type OcupanteDelPuesto, type Puesto } from '../../servicios/puestos.api';
import {
  aplicacionAbierta,
  aplicacionCerrada,
  datosDeAplicacion,
  resumenDeAplicacion,
  type EdicionDeAplicacion,
} from './edicion-de-aplicacion';

const textoDeAplicadas = (aplicadas: number): string =>
  aplicadas === 1 ? 'Se aplicó el puesto a 1 condición.' : `Se aplicó el puesto a ${aplicadas} condiciones.`;

/** Antes de mandar, dice con un resumen qué va a pasar. */
const confirmarAplicacion = (
  edicion: EdicionDeAplicacion,
  ocupantes: OcupanteDelPuesto[],
  puesto: Puesto,
): Promise<boolean> =>
  usarAvisos().confirmar({
    titulo: 'Aplicar el puesto',
    mensaje: resumenDeAplicacion(edicion, ocupantes, puesto),
    textoConfirmar: 'Aplicar',
    peligroso: true,
  });

/** Manda la aplicación y avisa a cuántas condiciones llegó. @returns Si el servidor la aceptó. */
async function aplicarElegidas(
  envio: ReturnType<typeof usarFormulario>,
  puestoId: string,
  datos: DatosDeAplicacion,
): Promise<boolean> {
  let aplicadas = 0;
  const aceptado = await envio.enviar(async () => {
    aplicadas = (await apiPuestos.aplicar(puestoId, datos)).aplicadas;
  });
  if (aceptado) usarAvisos().exito(textoDeAplicadas(aplicadas));
  return aceptado;
}

/**
 * «Aplicar a condiciones vigentes»: lleva lo que hoy dice el puesto a las condiciones que el usuario elija. Antes de
 * mandar, confirma con el resumen de lo que va a pasar; todo o nada, y reintentar no aplica dos veces.
 */
export function usarAplicarPuesto(
  puesto: Ref<Puesto | null>,
  ocupantes: Ref<OcupanteDelPuesto[]>,
  recargar: () => Promise<void>,
) {
  const formulario = usarFormulario();
  const edicion = ref<EdicionDeAplicacion>(aplicacionCerrada());
  let clave = crypto.randomUUID();

  const abrir = (): void => {
    edicion.value = aplicacionAbierta(ocupantes.value);
    formulario.errores.value = {};
    clave = crypto.randomUUID();
  };
  const cerrar = (): void => {
    edicion.value.abierta = false;
  };

  async function aplicar(): Promise<void> {
    if (!puesto.value || !(await confirmarAplicacion(edicion.value, ocupantes.value, puesto.value))) return;
    const datos = datosDeAplicacion(edicion.value, clave);
    if (!(await aplicarElegidas(formulario, puesto.value.id, datos))) return;
    cerrar();
    await recargar();
  }

  return { edicion, enviando: formulario.enviando, errores: formulario.errores, abrir, cerrar, aplicar };
}
