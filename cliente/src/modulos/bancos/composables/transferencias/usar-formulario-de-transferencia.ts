import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiTransferencias } from '../../servicios/transferencias.api';
import { solicitudDeTransferencia } from '../solicitudes/edicion-de-solicitud';
import { usarAprobacionRequerida } from '../solicitudes/usar-aprobacion-requerida';
import { crearConfirmandoLaDiferencia } from './crear-confirmando-la-diferencia';
import { datosDeTransferencia, edicionDe, type EdicionDeTransferencia } from './edicion-de-transferencia';

/**
 * Registra la transferencia; si el tipo real de una conversión se aleja de la referencia del día, el servidor lo
 * advierte y aquí se pide confirmar los montos antes de guardar.
 * @returns `true` solo si quedó registrada.
 */
async function registrarConfirmando(
  avisos: ReturnType<typeof usarAvisos>,
  registrar: (accion: () => Promise<unknown>) => Promise<boolean>,
  edicion: EdicionDeTransferencia,
): Promise<boolean> {
  let creada = false;
  const registrada = await registrar(async () => {
    creada = await crearConfirmandoLaDiferencia({
      datos: datosDeTransferencia(edicion),
      crear: (datos) => apiTransferencias.crear(datos),
      confirmar: (mensaje) => avisos.confirmar({ titulo: 'Revise los montos', mensaje, textoConfirmar: 'Guardar así' }),
    });
  });
  return registrada && creada;
}

/** La ventana de registrar una transferencia entre cuentas propias: abrirla y guardarla (o enviarla como solicitud si pide aprobación). */
export function usarFormularioDeTransferencia(alGuardar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeTransferencia>({ ...edicionDe(), abierta: false });

  function nueva(): void {
    edicion.value = edicionDe();
    errores.value = {};
  }

  const { requerida, registrar, solicitar } = usarAprobacionRequerida({
    edicion,
    enviar,
    datos: () => solicitudDeTransferencia(edicion.value),
    alTerminar: alGuardar,
  });

  async function guardar(): Promise<void> {
    if (!(await registrarConfirmando(avisos, registrar, edicion.value))) return;
    avisos.exito('Transferencia registrada.');
    edicion.value.abierta = false;
    await alGuardar();
  }

  return { edicion, enviando, errores, nueva, guardar, requerida, solicitar };
}
