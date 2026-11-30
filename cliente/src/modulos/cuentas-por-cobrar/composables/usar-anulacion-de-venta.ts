import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAutorizaciones } from '../servicios/autorizaciones.api';
import { apiVentas, type Venta } from '../servicios/ventas.api';
import type { Credenciales } from './usar-cobro';
import { hashDeLaOperacion } from './hash-de-autorizacion';

export interface DatosDeLaAnulacion extends Credenciales {
  motivo: string;
}

/** La venta es de un día anterior: quien autoriza necesita además el permiso de anular lo del pasado. */
const esDelPasado = (venta: Venta, hoy: string): boolean => venta.fecha < hoy;

/** Hoy según el reloj de este equipo (`AAAA-MM-DD`); solo avisa al servidor que la venta es antigua, él decide. */
const hoyLocal = (): string => new Date().toLocaleDateString('en-CA');

/** Pide la autorización de quien autoriza, ligada a esta venta, y con ella anula. @returns la venta y si fue autoaprobada. */
async function anularConAutorizacion(origen: Venta, datos: DatosDeLaAnulacion) {
  const { usuario, contrasena, motivo } = datos;
  const operacion = {
    accion: 'anular_venta' as const,
    cajaId: origen.cajaId,
    referencia: origen.id,
    monto: origen.total,
  };
  const { autorizacionId, autoaprobada } = await apiAutorizaciones.solicitar({
    ...operacion,
    usuario,
    contrasena,
    hashDeOperacion: await hashDeLaOperacion(operacion),
    delPasado: esDelPasado(origen, hoyLocal()),
  });
  return { venta: await apiVentas.anular(origen.id, motivo.trim(), autorizacionId), autoaprobada };
}

/**
 * Anular una venta de control (§4.8): primero la autorización de otra persona, ligada a esa venta, y luego la anulación
 * con su motivo. La venta anulada queda con su número y su marca.
 */
export function usarAnulacionDeVenta(venta: Ref<Venta | null>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const abierta = ref(false);

  async function anular(datos: DatosDeLaAnulacion): Promise<void> {
    const origen = venta.value;
    if (!origen) return;
    const anulada = await formulario.enviar(async () => {
      const resultado = await anularConAutorizacion(origen, datos);
      venta.value = resultado.venta;
      avisos.exito(resultado.autoaprobada ? 'Venta anulada. Quedó autoaprobada por usted.' : 'Venta anulada.');
    });
    if (anulada) abierta.value = false;
  }

  return { abierta, anulando: formulario.enviando, errores: formulario.errores, anular };
}
