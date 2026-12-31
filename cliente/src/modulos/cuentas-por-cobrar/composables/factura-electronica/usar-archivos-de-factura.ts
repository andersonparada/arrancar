import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { ArchivoDescargado } from '@/modulos/core/servicios/cliente-http';
import { abrirArchivo, compartirArchivo, guardarArchivo, imprimirDesde } from '@/modulos/core/utilidades/archivos';
import { apiFacturaElectronica, type DesdeDonde, type TipoDeArchivo } from '../../servicios/factura-electronica.api';

export type AccionConLaFactura = 'ver' | 'imprimir' | 'compartir' | 'xml';

const HACER: Record<Exclude<AccionConLaFactura, 'imprimir'>, (archivo: ArchivoDescargado) => void | Promise<void>> = {
  ver: abrirArchivo,
  compartir: compartirArchivo,
  xml: guardarArchivo,
};

/** Ver, imprimir, compartir o bajar el XML de la factura de una venta. */
export function usarArchivosDeFactura(ventaId: string, desde: DesdeDonde) {
  const avisos = usarAvisos();
  const ocupado = ref<AccionConLaFactura | null>(null);

  function imprimir(): void {
    const fallo = () => avisos.error('No se pudo imprimir la factura. Revise su conexión y vuelva a intentarlo.');
    imprimirDesde(apiFacturaElectronica.direccionParaImprimir(ventaId, desde), fallo);
  }

  async function hacer(accion: AccionConLaFactura): Promise<void> {
    if (accion === 'imprimir') return imprimir();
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

/** El PDF o el XML de una nota de crédito de la venta. */
export function usarNotasDeLaVenta(ventaId: string) {
  const avisos = usarAvisos();
  const notaEnCurso = ref<string | null>(null);

  async function bajarNota(tramiteId: string, tipo: TipoDeArchivo): Promise<void> {
    notaEnCurso.value = `${tramiteId}:${tipo}`;
    try {
      const archivo = await apiFacturaElectronica.descargarNota(ventaId, tramiteId, tipo);
      await (tipo === 'pdf' ? abrirArchivo : guardarArchivo)(archivo);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo abrir la nota de crédito.');
    } finally {
      notaEnCurso.value = null;
    }
  }

  return { notaEnCurso, bajarNota };
}

/** La constancia con que se cerró sin factura válida. */
export function usarConstanciaDelCierre(ventaId: string) {
  const avisos = usarAvisos();
  const bajando = ref(false);

  async function bajar(): Promise<void> {
    bajando.value = true;
    try {
      await guardarArchivo(await apiFacturaElectronica.descargarConstanciaDelCierre(ventaId));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo bajar la constancia.');
    } finally {
      bajando.value = false;
    }
  }

  return { bajando, bajar };
}
