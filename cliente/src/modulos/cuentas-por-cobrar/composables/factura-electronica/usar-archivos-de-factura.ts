import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { ArchivoDescargado } from '@/modulos/core/servicios/cliente-http';
import { abrirArchivo, compartirArchivo, guardarArchivo, imprimirArchivo } from '@/modulos/core/utilidades/archivos';
import { apiFacturaElectronica, type DesdeDonde, type TipoDeArchivo } from '../../servicios/factura-electronica.api';

export type AccionConLaFactura = 'ver' | 'imprimir' | 'compartir' | 'xml';

const HACER: Record<AccionConLaFactura, (archivo: ArchivoDescargado) => void | Promise<void>> = {
  ver: abrirArchivo,
  imprimir: imprimirArchivo,
  compartir: compartirArchivo,
  xml: guardarArchivo,
};

/** Ver, imprimir, compartir o bajar el XML de la factura de una venta. */
export function usarArchivosDeFactura(ventaId: string, desde: DesdeDonde) {
  const avisos = usarAvisos();
  const ocupado = ref<AccionConLaFactura | null>(null);

  async function hacer(accion: AccionConLaFactura): Promise<void> {
    const tipo: TipoDeArchivo = accion === 'xml' ? 'xml' : 'pdf';
    ocupado.value = accion;
    try {
      await HACER[accion](await apiFacturaElectronica.descargar(ventaId, tipo, desde));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo abrir la factura.');
    } finally {
      ocupado.value = null;
    }
  }

  return { ocupado, hacer };
}
