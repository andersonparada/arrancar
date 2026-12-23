import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAjustes, type Ajuste, type LineaDeAjuste } from '../../servicios/ajustes.api';
import { unaSolaVez } from '../compartido/una-sola-vez';
import { erroresDeSoporte, soporteDeLaLinea, soporteVacio, type EdicionDeSoporte } from './soporte-posterior';

type Enviar = ReturnType<typeof usarFormulario>['enviar'];

/** Envía el acta y devuelve el ajuste como quedó, o `null` si el servidor lo rechazó. */
async function enviarSoporte(
  enviar: Enviar,
  ajusteId: string,
  { linea, numero, archivo }: EdicionDeSoporte,
): Promise<Ajuste | null> {
  const salida: { ajuste: Ajuste | null } = { ajuste: null };
  const datos = { ajusteId, lineaId: linea!.id, numero: numero.trim() };
  await enviar(async () => {
    salida.ajuste = await apiAjustes.completarSoporte(datos, archivo!);
  });
  return salida.ajuste;
}

/**
 * La ventana que completa el soporte de un faltante ya aprobado: pide número y archivo, envía una sola vez y muestra
 * lo que el servidor avisa (por ejemplo, que el faltante es de un año anterior).
 */
export function usarSoportePosterior(ajuste: Ref<Ajuste | null>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(soporteVacio());
  const cerrar = () => (edicion.value = soporteVacio());

  function abrir(linea: LineaDeAjuste): void {
    errores.value = {};
    edicion.value = soporteDeLaLinea(linea);
  }

  const guardar = unaSolaVez<void>(async () => {
    const { linea } = edicion.value;
    if (!ajuste.value || !linea) return;
    errores.value = erroresDeSoporte(edicion.value);
    if (Object.keys(errores.value).length) return;
    const guardado = await enviarSoporte(enviar, ajuste.value.id, edicion.value);
    if (!guardado) return;
    ajuste.value = guardado;
    avisos.exito(`«${linea.articuloNombre}» quedó con soporte.`);
    guardado.avisos.forEach((aviso) => avisos.info(aviso));
    cerrar();
  });

  return { edicion, enviando, errores, abrir, cerrar, guardar };
}
