import { crearErrores } from '@/modulos/core/composables/usar-formulario';
import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { abrirArchivo } from '@/modulos/core/utilidades/archivos';
import { apiTrabajadores } from '../../servicios/trabajadores.api';
import {
  certificadoAbierto,
  certificadoCerrado,
  consultaDelCertificado,
  problemasDelCertificado,
  type EdicionDeCertificado,
} from './edicion-de-certificado';

type Edicion = Ref<EdicionDeCertificado>;

/** Pide el PDF y lo abre; mientras se genera, bloquea el botón para que un doble clic no deje dos entradas de auditoría. */
async function imprimirElCertificado(edicion: Edicion, imprimiendo: Ref<boolean>): Promise<void> {
  imprimiendo.value = true;
  try {
    const pedido = consultaDelCertificado(edicion.value);
    abrirArchivo(await apiTrabajadores.certificadoDeTrabajo(edicion.value.relacionId, pedido));
    edicion.value.abierta = false;
  } catch (error) {
    usarAvisos().error(error instanceof Error ? error.message : 'No se pudo generar el certificado.');
  } finally {
    imprimiendo.value = false;
  }
}

/**
 * El certificado de trabajo de una relación terminada: la ventana pregunta qué pidió el trabajador que conste y abre el
 * PDF. Si el servidor lo rechaza, su mensaje sale tal cual.
 */
export function usarCertificadoDeTrabajo() {
  const edicion = ref<EdicionDeCertificado>(certificadoCerrado());
  const errores = crearErrores();
  const imprimiendo = ref(false);

  async function imprimir(): Promise<void> {
    errores.value = problemasDelCertificado(edicion.value);
    if (Object.keys(errores.value).length || imprimiendo.value) return;
    await imprimirElCertificado(edicion, imprimiendo);
  }

  function abrir(relacionId: string): void {
    edicion.value = certificadoAbierto(relacionId);
    errores.value = {};
  }

  return { edicion, errores, imprimiendo, abrir, cerrar: () => (edicion.value.abierta = false), imprimir };
}
