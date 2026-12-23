import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { quitarErrorAlCambiar, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRecepciones, type LineaPorRecibir } from '../../servicios/recepciones.api';
import {
  datosDelDescarte,
  descarteVacio,
  edicionDeDescarte,
  faltantesDelDescarte,
  resumenDelDescarte,
  type EdicionDeDescarte,
} from './edicion-de-descarte';

const CLAVE_DE_LA_CAUSA = 'inventarios.recepciones.causa_al_descartar_compra_anterior';

const textoDeDescarte = (linea: LineaPorRecibir): string =>
  linea.esInventario
    ? 'La línea se descartó: ya no es inventario en el Libro de compras.'
    : 'La línea se descartó. El Libro de compras no cambió.';

/** El descarte quedó hecho: cierra la ventana, repite los avisos del servidor y trae de nuevo la bandeja. */
function usarFinDelDescarte(edicion: Ref<EdicionDeDescarte>, alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  return async function terminar(linea: LineaPorRecibir, delServidor: string[]): Promise<void> {
    edicion.value.abierta = false;
    avisos.exito(textoDeDescarte(linea));
    delServidor.forEach((aviso) => avisos.info(aviso));
    await alTerminar();
  };
}

/** Revisa lo que falta, envía el descarte y deja la ventana abierta si algo falla. */
function usarEnvioDeDescarte(
  objetivo: Ref<LineaPorRecibir | null>,
  edicion: Ref<EdicionDeDescarte>,
  alTerminar: () => Promise<void>,
) {
  const terminar = usarFinDelDescarte(edicion, alTerminar);
  const { enviando, errores, enviar } = usarFormulario();
  quitarErrorAlCambiar(errores, 'causa', () => edicion.value.causa);

  async function guardar(): Promise<void> {
    const linea = objetivo.value;
    if (enviando.value || !linea) return;
    errores.value = faltantesDelDescarte(edicion.value, linea.preguntaDeCausa);
    if (Object.keys(errores.value).length) return;
    const datos = datosDelDescarte(edicion.value, linea.preguntaDeCausa);
    let delServidor: string[] = [];
    const aceptado = await enviar(async () => {
      delServidor = (await apiRecepciones.descartar(linea.lineaId, datos)).avisos;
    });
    if (aceptado) await terminar(linea, delServidor);
  }

  return { enviando, errores, guardar };
}

/** La ventana de descarte: la línea deja de ser inventario en el Libro de compras, con su motivo y su causa. */
export function usarDescarte(alTerminar: () => Promise<void>) {
  const sesion = usarSesion();
  const objetivo = ref<LineaPorRecibir | null>(null);
  const edicion = ref(descarteVacio());
  const envio = usarEnvioDeDescarte(objetivo, edicion, alTerminar);

  function abrir(linea: LineaPorRecibir): void {
    objetivo.value = linea;
    envio.errores.value = {};
    const propuesta = sesion.config(CLAVE_DE_LA_CAUSA, 'saldos_iniciales');
    edicion.value = edicionDeDescarte(linea.preguntaDeCausa, propuesta);
  }

  const resumen = computed(() => (objetivo.value ? resumenDelDescarte(objetivo.value, edicion.value.yaEnSaldos) : ''));

  return { ...envio, edicion, objetivo, resumen, abrir };
}
