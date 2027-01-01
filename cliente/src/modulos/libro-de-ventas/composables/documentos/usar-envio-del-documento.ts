import { ref, watch } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import {
  preguntaDe,
  type RespuestaSobreLasVentas,
  type VentasPorLigar,
} from '@/modulos/core/utilidades/ventas-anotadas';
import { apiDocumentos, type RegistroDeDocumento } from '../../servicios/documentos.api';
import { avisoDeLaFalta } from './avisos-de-la-falta';
import { pideConfirmarFesp } from './confirmacion-de-fesp';
import {
  datosDeDocumento,
  pendientesDeEdicion,
  pendientesDelIvaDeLaNota,
  type EdicionDeDocumento,
} from './edicion-de-documento';
import { usarConfirmacionDeFesp } from './usar-confirmacion-de-fesp';
import { usarTiposDelRegistro } from './usar-tipos-del-registro';

/** El servidor no supo el IVA de la nota sobre factura anterior: el campo sale a la vista y se vuelve obligatorio. */
function usarPedidoDeIva(edicion: EdicionDeDocumento) {
  const pideElIva = ref(false);
  watch(
    () => edicion.usaFacturaAnterior,
    () => (pideElIva.value = false),
  );
  const pendientesCon = () => [...pendientesDeEdicion(edicion), ...pendientesDelIvaDeLaNota(edicion, pideElIva.value)];
  return { pideElIva, pendientesCon };
}

function datosParaRegistrar(edicion: EdicionDeDocumento, tipoConfirmado: boolean, confirmar?: { motivo: string }) {
  return { ...datosDeDocumento(edicion), ...(tipoConfirmado && { tipoConfirmado }), ...(confirmar && { confirmar }) };
}

function textoDelRechazo(error: unknown): string | null {
  if (error instanceof ErrorApi && error.erroresCampos.length > 0) return 'Revise los campos marcados.';
  return error instanceof Error ? error.message : null;
}

/** Lo que el formulario muestra de un envío. */
function usarEstadoDelEnvio() {
  const problema = ref<string | null>(null);
  const intentado = ref(false);
  const confirmacion = usarConfirmacionDeFesp();
  /** Lo atiende la ventana de la venta ya anotada, en vez de tratarse como un rechazo. */
  const alPreguntar = { abrir: (_: VentasPorLigar) => {} };
  return { problema, intentado, confirmacion, alPreguntar };
}

type Estado = ReturnType<typeof usarEstadoDelEnvio> & ReturnType<typeof usarPedidoDeIva>;

/** Lo que el servidor rechazó: pide confirmar, pregunta por la venta o es un error a la vista. */
function rechazar({ confirmacion, alPreguntar, pideElIva, problema }: Estado, error: unknown): void {
  if (pideConfirmarFesp(error)) return confirmacion.abrir();
  const halladas = preguntaDe(error);
  if (halladas) return alPreguntar.abrir(halladas);
  pideElIva.value = error instanceof ErrorApi && error.codigo === 'iva_de_la_nota_requerido';
  problema.value = textoDelRechazo(error);
  throw error;
}

/** Registrar el documento: valida lo evidente, envía y deja el motivo del rechazo a la vista, no solo en un aviso. */
export function usarEnvio(edicion: EdicionDeDocumento) {
  const { enviando, errores, enviar } = usarFormulario();
  const estado = { ...usarEstadoDelEnvio(), ...usarPedidoDeIva(edicion) };
  const tipos = usarTiposDelRegistro(edicion);

  /** Con la respuesta sobre las ventas anotadas; lo que falle lo dice la ventana. */
  const contestar = (respuesta: RespuestaSobreLasVentas) =>
    apiDocumentos.registrar({ ...datosParaRegistrar(edicion, !!tipos.aviso), ...respuesta });

  async function registrar(confirmar?: { motivo: string }): Promise<RegistroDeDocumento | null> {
    estado.intentado.value = true;
    estado.problema.value = avisoDeLaFalta(estado.pendientesCon()) || null;
    if (estado.problema.value || !(await tipos.confirmar())) return null;
    let creado: RegistroDeDocumento | null = null;
    await enviar(async () => {
      try {
        creado = await apiDocumentos.registrar(datosParaRegistrar(edicion, !!tipos.aviso, confirmar));
      } catch (error) {
        rechazar(estado, error);
      }
    });
    return creado;
  }

  return { ...estado, enviando, errores, contestar, registrar, tipos };
}

export type Envio = ReturnType<typeof usarEnvio>;
