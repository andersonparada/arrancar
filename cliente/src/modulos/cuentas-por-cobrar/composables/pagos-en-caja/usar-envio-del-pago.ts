import { ref, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPagosEnCaja } from '../../servicios/pagos-en-caja.api';
import type { MedioParaCobrar, PagoEnCaja } from '../../servicios/pagos-en-caja.api';
import { crearClaveDeIdempotencia, esRechazoDefinitivo } from './clave-de-idempotencia';
import { erroresDelPago, solicitudDePago, type EdicionDePago, type ResumenDelPago } from './edicion-de-pago';
import { pagoPendienteDe, type SolicitudEnviada } from './pago-pendiente';
import { confirmacionDelPago } from './textos-del-pago';
import type { usarDeudaDelCliente } from './usar-datos-del-pago';

export interface Envio {
  edicion: Ref<EdicionDePago>;
  deuda: ReturnType<typeof usarDeudaDelCliente>;
  medio: ComputedRef<MedioParaCobrar | null>;
  resumen: ComputedRef<ResumenDelPago>;
  /** Lo enviado que no se sabe si entró; mientras tenga algo, la pantalla no cambia. */
  sinConfirmar: Ref<SolicitudEnviada | null>;
  /** Tras cada envío, salga bien o mal: lo recibido en el turno pudo cambiar. */
  alEnviar: () => void;
}

/** Muestra lo que va a pasar y espera el sí del cajero. */
function usarConfirmacionDelPago({ deuda, medio, resumen }: Envio) {
  const avisos = usarAvisos();
  return (): Promise<boolean> => {
    const texto = { cliente: deuda.deuda.value?.clienteNombre ?? '', medio: medio.value!.nombre };
    const mensaje = confirmacionDelPago(resumen.value, texto);
    return avisos.confirmar({ titulo: 'Confirmar el pago', mensaje, textoConfirmar: 'Recibir el pago' });
  };
}

/** Revisa lo escrito, lo confirma con el cajero y arma lo que se va a enviar. */
function usarPreparacionDelPago(envio: Envio, errores: Ref<Record<string, string>>) {
  const { edicion, deuda, medio } = envio;
  const confirmar = usarConfirmacionDelPago(envio);
  const clave = crearClaveDeIdempotencia();

  async function preparar(): Promise<SolicitudEnviada | null> {
    const cargos = deuda.deuda.value?.cargos ?? [];
    errores.value = erroresDelPago(edicion.value, cargos, medio.value);
    if (Object.keys(errores.value).length > 0 || !(await confirmar())) return null;
    const solicitud = solicitudDePago(edicion.value, cargos, medio.value!);
    return { ...solicitud, claveDeIdempotencia: clave.para(solicitud) };
  }

  return { preparar, olvidarLaClave: () => clave.olvidar() };
}

/** Registra el pago con el reparto de errores del formulario y devuelve también el fallo, si lo hubo. */
function usarIntentoDePago() {
  const { enviando, errores, enviar } = usarFormulario();

  async function intentar(
    solicitud: SolicitudEnviada,
  ): Promise<{ pago: PagoEnCaja | null; bien: boolean; fallo: unknown }> {
    let pago: PagoEnCaja | null = null;
    let fallo: unknown;
    const bien = await enviar(async () => {
      try {
        pago = await apiPagosEnCaja.registrar(solicitud);
      } catch (error) {
        fallo = error;
        throw error;
      }
    });
    return { pago, bien, fallo };
  }

  return { intentar, errores, enviando };
}

/** El pago pendiente de quien tiene la sesión, en su empresa. */
function pendienteDeLaSesion() {
  const sesion = usarSesion();
  return () => pagoPendienteDe({ usuarioId: sesion.usuario?.id, empresaId: sesion.empresa?.id });
}

/** Recupera al abrir lo que quedó sin confirmar y lo suelta cuando el cajero empieza otro pago. */
function usarPagoSinConfirmar({ edicion, sinConfirmar }: Envio) {
  const pendiente = pendienteDeLaSesion();
  const guardado = pendiente().leer();
  if (guardado) {
    edicion.value = guardado.edicion;
    sinConfirmar.value = guardado.solicitud;
  }

  function soltar(): void {
    sinConfirmar.value = null;
    pendiente().borrar();
  }

  return { pendiente, soltar };
}

/**
 * Envía el pago; los errores del servidor vuelven a su campo. Si no hubo una respuesta definitiva, guarda lo enviado:
 * el reintento manda exactamente lo mismo, con la misma clave, aunque lo que se debe ya haya cambiado (§4.7). Se guarda
 * antes de enviar, para que no se pierda si la sesión vence o se recarga la página.
 */
export function usarEnvioDelPago(envio: Envio) {
  const { intentar, errores, enviando } = usarIntentoDePago();
  const { preparar, olvidarLaClave } = usarPreparacionDelPago(envio, errores);
  const resultado = ref<PagoEnCaja | null>(null);
  const { sinConfirmar } = envio;
  const { pendiente, soltar } = usarPagoSinConfirmar(envio);

  async function mandar(solicitud: SolicitudEnviada): Promise<void> {
    const esReintento = sinConfirmar.value !== null;
    // Antes de enviar: un 401 limpia la sesión, y después ya no se sabría de quién era.
    const guardado = pendiente();
    guardado.guardar({ solicitud, edicion: envio.edicion.value });
    const { pago, bien, fallo } = await intentar(solicitud);
    if (bien) resultado.value = pago;
    const rechazado = !bien && esRechazoDefinitivo(fallo, { esReintento });
    sinConfirmar.value = bien || rechazado ? null : solicitud;
    if (!sinConfirmar.value) guardado.borrar();
    if (bien) olvidarLaClave();
    // Si el servidor lo rechazó, lo que se debe pudo cambiar (otra caja cobró): se vuelve a pedir.
    if (rechazado) void envio.deuda.cargar();
    envio.alEnviar();
  }

  async function registrar(): Promise<void> {
    const solicitud = sinConfirmar.value ?? (await preparar());
    if (solicitud) await mandar(solicitud);
  }

  return { registrar, resultado, sinConfirmar, soltar, errores, enviando };
}
