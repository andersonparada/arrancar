import { ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import { apiRestos, type OpcionesDeLaLinea } from '../../servicios/restos.api';
import {
  datosDeResto,
  erroresDeResto,
  restoConNota,
  restoSinNota,
  restoVacio,
  type EdicionDeResto,
} from './edicion-de-resto';

/** Lo que se puede hacer con la línea; si el servidor falla, lo dice y devuelve `null`. */
export function usarOpcionesDeLaLinea() {
  const avisos = usarAvisos();
  return async function pedir(lineaId: string): Promise<OpcionesDeLaLinea | null> {
    try {
      return await apiRestos.opciones(lineaId);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo ver qué se puede hacer con la línea.');
      return null;
    }
  };
}

function usarEnvioDeResto(edicion: Ref<EdicionDeResto>, alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<void> {
    if (enviando.value) return;
    errores.value = erroresDeResto(edicion.value);
    if (Object.keys(errores.value).length) return;
    let delServidor: string[] = [];
    const aceptado = await enviar(async () => {
      const respuesta = await apiRestos.descartar(edicion.value.lineaId, datosDeResto(edicion.value));
      delServidor = respuesta.avisos;
    });
    if (!aceptado) return;
    edicion.value.abierta = false;
    avisos.exito('El resto salió de lo pendiente; queda en «Descartadas».');
    delServidor.forEach((aviso) => avisos.info(aviso));
    await alTerminar();
  }

  return { enviando, errores, guardar };
}

/** La ventana «Descartar el resto», sin nota o con la nota de crédito que cubre lo que nunca llegó. */
export function usarResto(alTerminar: () => Promise<void>) {
  const edicion = ref(restoVacio());
  const envio = usarEnvioDeResto(edicion, alTerminar);
  const pedir = usarOpcionesDeLaLinea();
  const avisos = usarAvisos();
  const router = useRouter();
  const sesion = usarSesion();

  function mostrar(nueva: EdicionDeResto): void {
    envio.errores.value = {};
    const conPermiso = sesion.puede('inventarios.costos-adicionales.crear');
    edicion.value = { ...nueva, puedeSerCosto: nueva.puedeSerCosto && conPermiso };
  }

  async function abrir(linea: LineaPorRecibir): Promise<void> {
    const opciones = await pedir(linea.lineaId);
    if (!opciones) return;
    if (!opciones.resto) return avisos.error('A esta línea ya no le queda un resto que descartar.');
    mostrar(restoSinNota(linea, opciones));
  }

  const abrirConNota = (nota: LineaPorRecibir, opciones: OpcionesDeLaLinea) => mostrar(restoConNota(nota, opciones));

  /** La merma normal no se descarta: se reparte como costo adicional, con la línea ya elegida. */
  const irAlCosto = () =>
    router.push({ name: 'inventarios.movimientos.costo-adicional', query: { lineaId: edicion.value.lineaId } });

  return { ...envio, edicion, abrir, abrirConNota, irAlCosto };
}
