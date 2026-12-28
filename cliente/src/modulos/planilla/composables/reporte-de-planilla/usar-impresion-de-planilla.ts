import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi, type ArchivoDescargado } from '@/modulos/core/servicios/cliente-http';
import { abrirArchivo, guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiVacaciones } from '../../servicios/vacaciones.api';
import { apiReporteDePlanilla } from '../../servicios/reporte-de-planilla.api';
import { mensajeDeImpresion } from './edicion-de-reporte-de-planilla';

/** Lo que se le dice a quien no pudo imprimir: el aviso propio del código, o lo que dijo el servidor. */
function textoDelFallo(error: unknown): string {
  const codigo = error instanceof ErrorApi ? error.codigo : undefined;
  return mensajeDeImpresion(codigo, error instanceof Error ? error.message : 'No se pudo generar el archivo.');
}

const constanciasDeVacaciones = (planillaId: string, novedadId?: string) =>
  novedadId ? apiVacaciones.constanciaDelGoce(novedadId) : apiVacaciones.constanciasDeLaPlanilla(planillaId);

/**
 * Los recibos en PDF (de toda la planilla o de un trabajador) y el Excel del reporte. Mientras se genera el archivo
 * el botón se bloquea para que un doble clic no gaste el límite de impresos; si el servidor rechaza el pedido, el
 * aviso dice por qué y qué hacer.
 */
export function usarImpresionDePlanilla() {
  const avisos = usarAvisos();
  const imprimiendo = ref(false);

  async function ejecutar(obtener: () => Promise<ArchivoDescargado>, mostrar: (a: ArchivoDescargado) => void) {
    if (imprimiendo.value) return;
    imprimiendo.value = true;
    try {
      mostrar(await obtener());
    } catch (error) {
      avisos.error(textoDelFallo(error));
    } finally {
      imprimiendo.value = false;
    }
  }

  return {
    imprimiendo,
    /** Sin `trabajadorId` salen todos los recibos, uno por hoja; con él, solo el de esa persona. */
    imprimirRecibos: (planillaId: string, trabajadorId?: string) =>
      ejecutar(() => apiReporteDePlanilla.recibosEnPdf(planillaId, trabajadorId), abrirArchivo),
    /** Las constancias de liquidación de un finiquito: todas, o solo la de la persona. */
    imprimirConstancias: (planillaId: string, trabajadorId?: string) =>
      ejecutar(() => apiReporteDePlanilla.constanciasEnPdf(planillaId, trabajadorId), abrirArchivo),
    /** Las constancias de vacaciones: las de toda la planilla o, con `novedadId`, la de un goce. */
    imprimirVacaciones: (planillaId: string, novedadId?: string) =>
      ejecutar(() => constanciasDeVacaciones(planillaId, novedadId), abrirArchivo),
    exportar: (planillaId: string) => ejecutar(() => apiReporteDePlanilla.exportar(planillaId), guardarArchivo),
  };
}
