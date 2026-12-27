import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConteos, type LineaDeConteo } from '../../servicios/conteos.api';
import { crearClaveDeCaptura } from '../cabezas/clave-de-captura';
import {
  datosDelFaltanteDeLote,
  datosDelSobrante,
  diferenciaNueva,
  erroresDeDiferencia,
  esFaltante,
  type EdicionDeDiferencia,
} from './edicion-de-diferencia';

/** Manda la baja o el alta con la clave de esa captura. */
function crearEnvio(conteoId: () => string) {
  const clave = crearClaveDeCaptura();

  function mandar(actual: EdicionDeDiferencia) {
    if (esFaltante(actual)) {
      const datos = datosDelFaltanteDeLote(actual);
      return apiConteos.registrarFaltante(conteoId(), { ...datos, claveDeCaptura: clave.para(datos) });
    }
    const datos = datosDelSobrante(actual);
    return apiConteos.registrarSobrante(conteoId(), { ...datos, claveDeCaptura: clave.para(datos) });
  }

  return { mandar, usada: clave.usada };
}

/** Confirmar lo que faltó (baja) o lo que sobró (alta) en un lote contado. */
export function usarDiferenciasDeLotes(conteoId: () => string, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeDiferencia>(diferenciaNueva());
  const envio = crearEnvio(conteoId);
  const cerrar = () => (edicion.value = diferenciaNueva());

  function abrir(linea: LineaDeConteo): void {
    edicion.value = diferenciaNueva(linea);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    errores.value = erroresDeDiferencia(edicion.value);
    if (Object.keys(errores.value).length) return;
    const actual = edicion.value;
    if (!(await enviar(() => envio.mandar(actual)))) return;
    envio.usada();
    usarAvisos().exito(esFaltante(actual) ? 'Faltante dado de baja.' : 'Sobrante anotado en el lote.');
    cerrar();
    await recargar();
  }

  return { edicion, errores, enviando, abrir, guardar, cerrar };
}
