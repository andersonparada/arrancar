import { computed, ref, watch, type Ref } from 'vue';
import { apiDocumentos, type DocumentoEnLista, type FichaDeDocumento } from '../../servicios/documentos.api';
import { otrosRecibosDelProveedor, sumaDeRecibos, type EdicionDeFactura } from './factura-de-recibo';

/**
 * Los demás recibos del proveedor que la factura puede cubrir. Al escogerlos, el total propuesto sigue a la suma
 * mientras nadie haya escrito otro.
 */
export function usarOtrosRecibos(recibo: FichaDeDocumento, edicion: Ref<EdicionDeFactura>) {
  const otros = ref<DocumentoEnLista[]>([]);
  const suma = computed(() => sumaDeRecibos(recibo.totales.total, otros.value, edicion.value.otrosRecibos));

  watch(suma, (nueva, anterior) => {
    if (edicion.value.total === anterior) edicion.value.total = nueva;
  });

  /** Sin permiso o si falla, la factura se anota solo para este recibo. */
  async function buscar(): Promise<void> {
    const consulta = { sinFactura: 'true', proveedorId: recibo.proveedorId, limite: 100 };
    const pagina = await apiDocumentos.listar(consulta).catch(() => null);
    otros.value = otrosRecibosDelProveedor(pagina?.elementos ?? [], recibo.id);
  }

  return { otros, suma, buscar };
}
