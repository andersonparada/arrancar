/** La venta con factura de la que no se supo si se guardó: qué factura es y en qué caja se envió. */
import { watch, type Ref } from 'vue';
import type { VentaConFacturaPedida } from '../../servicios/tipos-de-venta-con-factura';
import type { VentaPedida } from '../../servicios/ventas.api';
import type { usarCobro } from '../usar-cobro';
import type { FacturaEnEdicion } from './edicion-de-factura';

type Identidad = Pick<FacturaEnEdicion, 'serie' | 'numero'>;

/** Con otra serie u otro número (o el formulario vacío tras recargar), lo escrito no es la venta sin confirmar. */
export function otraFacturaSinConfirmar(pendiente: VentaPedida, escrita: Identidad): string | null {
  const { serie, numero } = pendiente as unknown as VentaConFacturaPedida;
  if (serie === escrita.serie.trim() && numero === escrita.numero.trim()) return null;
  return `Primero toque «Comprobar»: la factura ${serie}-${numero} sigue sin confirmar.`;
}

/** La venta sin confirmar se busca por su caja: la pantalla muestra esa mientras dure la duda. */
export function fijarLaCajaPendiente(cajaId: Ref<string | null>, cobro: ReturnType<typeof usarCobro>): void {
  const fijar = () => {
    const pendiente = cobro.ventaPendiente();
    if (pendiente) cajaId.value = pendiente.cuerpo.cajaId;
  };
  watch([cajaId, cobro.sinConfirmar], fijar, { immediate: true });
}
