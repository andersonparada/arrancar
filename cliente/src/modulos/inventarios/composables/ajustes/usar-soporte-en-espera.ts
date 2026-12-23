import { ref, type Ref } from 'vue';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import { apiSoporteDeAjuste as api } from '../../servicios/soporte-de-ajuste.api';
import {
  erroresEnEspera,
  esperaDe,
  esperaVacia,
  numeroDeLaEdicion,
  type EdicionEnEspera,
} from './soporte-mientras-espera';
import { subirSiHayArchivo, usarEnvioDelSoporte } from './usar-envio-del-soporte';

async function guardarEnEspera(ajusteId: string, edicion: EdicionEnEspera): Promise<Ajuste> {
  const linea = { ajusteId, lineaId: edicion.linea!.id };
  if (edicion.modo === 'numero') return api.anotarNumero(linea, numeroDeLaEdicion(edicion));
  const soporteArchivoId = await subirSiHayArchivo((archivo) => api.guardarArchivo(ajusteId, archivo), edicion.archivo);
  const datos = { ...numeroDeLaEdicion(edicion), soporteArchivoId, causa: edicion.causa!, costoTotal: null };
  return api.corregirLineaDeConteo(linea, datos);
}

/** La ventana de un faltante que espera aprobación: número y fecha y, si nació de un conteo, causa y archivo. */
export function usarSoporteEnEspera(ajuste: Ref<Ajuste | null>) {
  const edicion = ref(esperaVacia());
  const envio = usarEnvioDelSoporte(ajuste, () => (edicion.value = esperaVacia()));

  function abrir(linea: LineaDeAjuste, modo: EdicionEnEspera['modo']): void {
    envio.errores.value = {};
    edicion.value = esperaDe(linea, modo);
  }

  const guardar = envio.guardarCon(
    () => erroresEnEspera(edicion.value),
    () => [
      () => guardarEnEspera(ajuste.value!.id, edicion.value),
      `Guardado en «${edicion.value.linea!.articuloNombre}».`,
    ],
  );

  return { edicion, enviando: envio.enviando, errores: envio.errores, abrir, cerrar: envio.cerrar, guardar };
}
