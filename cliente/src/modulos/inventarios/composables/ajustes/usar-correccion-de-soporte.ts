import { ref, type Ref } from 'vue';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import { apiSoporteDeAjuste as api } from '../../servicios/soporte-de-ajuste.api';
import { correccionDe, correccionVacia, erroresDeCorreccion, type EdicionDeCorreccion } from './correccion-de-soporte';
import { numeroDeLaEdicion } from './soporte-mientras-espera';
import { subirSiHayArchivo, usarEnvioDelSoporte } from './usar-envio-del-soporte';

async function corregir(ajusteId: string, edicion: EdicionDeCorreccion): Promise<Ajuste> {
  const linea = { ajusteId, lineaId: edicion.linea!.id };
  const motivo = { motivo: edicion.motivo.trim(), tambienLasQueLoComparten: edicion.tambienLasQueLoComparten };
  if (edicion.modo === 'dejar') return api.dejarSinSoporte(linea, motivo);
  const soporteArchivoId = await subirSiHayArchivo((archivo) => api.guardarArchivo(ajusteId, archivo), edicion.archivo);
  return api.corregir(linea, { ...numeroDeLaEdicion(edicion), soporteArchivoId, ...motivo });
}

/** La ventana que corrige el soporte de un faltante aprobado o lo deja sin soporte. */
export function usarCorreccionDeSoporte(ajuste: Ref<Ajuste | null>) {
  const edicion = ref(correccionVacia());
  const envio = usarEnvioDelSoporte(ajuste, () => (edicion.value = correccionVacia()));

  function abrir(linea: LineaDeAjuste, modo: EdicionDeCorreccion['modo']): void {
    envio.errores.value = {};
    edicion.value = correccionDe(linea, modo);
  }

  const guardar = envio.guardarCon(
    () => erroresDeCorreccion(edicion.value),
    () => [
      () => corregir(ajuste.value!.id, edicion.value),
      edicion.value.modo === 'dejar'
        ? `«${edicion.value.linea!.articuloNombre}» quedó sin soporte.`
        : 'Soporte corregido.',
    ],
  );

  return { edicion, enviando: envio.enviando, errores: envio.errores, abrir, cerrar: envio.cerrar, guardar };
}
