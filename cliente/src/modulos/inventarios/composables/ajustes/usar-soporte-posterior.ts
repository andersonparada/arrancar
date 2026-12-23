import { ref, type Ref } from 'vue';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import { apiSoporteDeAjuste as api } from '../../servicios/soporte-de-ajuste.api';
import { numeroDeLaEdicion } from './soporte-mientras-espera';
import { erroresDeSoporte, soporteDeLaLinea, soporteVacio, type EdicionDeSoporte } from './soporte-posterior';
import { subirSiHayArchivo, usarEnvioDelSoporte } from './usar-envio-del-soporte';

/** El archivo se sube aparte y luego se liga, para no mandar datos en la dirección. */
async function completar(ajusteId: string, edicion: EdicionDeSoporte): Promise<Ajuste> {
  const soporteArchivoId = await subirSiHayArchivo((archivo) => api.guardarArchivo(ajusteId, archivo), edicion.archivo);
  const linea = { ajusteId, lineaId: edicion.linea!.id };
  return api.completar(linea, { ...numeroDeLaEdicion(edicion), soporteArchivoId });
}

/** La ventana que completa el soporte de un faltante ya aprobado. */
export function usarSoportePosterior(ajuste: Ref<Ajuste | null>) {
  const edicion = ref(soporteVacio());
  const envio = usarEnvioDelSoporte(ajuste, () => (edicion.value = soporteVacio()));

  function abrir(linea: LineaDeAjuste): void {
    envio.errores.value = {};
    edicion.value = soporteDeLaLinea(linea);
  }

  const guardar = envio.guardarCon(
    () => erroresDeSoporte(edicion.value),
    () => [
      () => completar(ajuste.value!.id, edicion.value),
      `«${edicion.value.linea!.articuloNombre}» quedó con soporte.`,
    ],
  );

  return { edicion, enviando: envio.enviando, errores: envio.errores, abrir, cerrar: envio.cerrar, guardar };
}
