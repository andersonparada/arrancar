import { computed, reactive, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiChequeras, type Chequera, type ChequeraConAviso } from '../../servicios/chequeras.api';
import { apiFormatosDeCheque } from '../../servicios/formatos-de-cheque.api';
import type { FormatoDeChequeGuardado, PlantillaDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import {
  formatoDeChequeraDeValor,
  opcionesDeFormatoDeChequera,
  valorDelFormatoDeChequera,
} from './formato-de-chequera';
import { usarAjusteFinoDeChequera } from './usar-ajuste-fino-de-chequera';

/** Los formatos de la cuenta y las plantillas de fábrica: se traen al abrir la ventana, no antes. */
function usarCatalogoDeFormatos() {
  const avisos = usarAvisos();
  const formatos = ref<FormatoDeChequeGuardado[]>([]);
  const plantillas = ref<PlantillaDeCheque[]>([]);

  async function traer(): Promise<boolean> {
    try {
      [formatos.value, plantillas.value] = await Promise.all([
        apiFormatosDeCheque.listar(),
        apiFormatosDeCheque.plantillas(),
      ]);
      return true;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar los formatos.');
      return false;
    }
  }

  const opciones = (actual: string) => opcionesDeFormatoDeChequera(formatos.value, plantillas.value, actual);
  return { opciones, traer };
}

/** Lo que se dice al guardar: si cambiar de base le quitó el ajuste, hay que volver a probar. */
function textoDeGuardado(respuesta: ChequeraConAviso, conAjuste: boolean): string {
  if (respuesta.ajusteFinoVaciado) {
    return 'Formato asignado. Se quitó el ajuste fino porque era de otro papel: pruebe de nuevo.';
  }
  if (!conAjuste) return 'Formato de impresión asignado.';
  return 'Ajuste guardado. Imprima la prueba para comprobar que quedó alineado.';
}

interface Envio {
  destino: Chequera;
  valor: string;
  ajuste: Record<string, unknown> | undefined;
}

/** Manda el formato elegido (y el ajuste fino, si se tocó); devuelve la chequera guardada o `null` si falló. */
async function asignar(envio: Envio, enviar: (accion: () => Promise<unknown>) => Promise<boolean>) {
  const cuerpo = { ...formatoDeChequeraDeValor(envio.valor), ...(envio.ajuste ? { ajuste: envio.ajuste } : {}) };
  const resultado: { guardada: ChequeraConAviso | null } = { guardada: null };
  const llamar = async () => (resultado.guardada = await apiChequeras.asignarFormato(envio.destino.id, cuerpo));
  return (await enviar(llamar)) ? resultado.guardada : null;
}

/** Qué chequera está abierta, qué formato se eligió y las opciones; abrirla trae el catálogo y su ajuste fino. */
function usarVentanaDelFormato(errores: Ref<Record<string, string>>) {
  const catalogo = usarCatalogoDeFormatos();
  const fino = usarAjusteFinoDeChequera();
  const chequera = ref<Chequera | null>(null);
  const valor = ref('');
  const opciones = computed(() => catalogo.opciones(valor.value));
  /** Solo se ajusta el formato que ya tiene la chequera: si eligió otro, primero se guarda. */
  const ajustable = computed(() => !!chequera.value && valor.value === valorDelFormatoDeChequera(chequera.value));

  async function abrirFormato(elegida: Chequera): Promise<void> {
    if (!(await catalogo.traer())) return;
    valor.value = valorDelFormatoDeChequera(elegida);
    errores.value = {};
    chequera.value = elegida;
    await fino.traerAjuste(elegida);
  }

  return { chequera, valor, opciones, ajustable, fino, abrirFormato };
}

/**
 * Elegir con qué formato se imprimen los cheques de una chequera y ajustarlo con precisión; al guardar se recarga la
 * lista. `formato` es lo que muestra la ventana (la chequera, la opción, las opciones, el envío, los errores y el ajuste fino).
 */
export function usarFormatoDeChequera(alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { chequera, valor, opciones, ajustable, fino, abrirFormato } = usarVentanaDelFormato(errores);

  async function guardarFormato(): Promise<void> {
    const destino = chequera.value;
    if (!destino) return;
    const problema = ajustable.value ? fino.ajuste.problemas[0] : undefined;
    if (problema) return avisos.error(problema);
    const ajuste = ajustable.value ? fino.ajusteAMandar() : undefined;
    const guardada = await asignar({ destino, valor: valor.value, ajuste }, enviar);
    if (!guardada) return;
    avisos.exito(textoDeGuardado(guardada, !!ajuste));
    await alTerminar();
    if (ajuste) await fino.traerAjuste({ ...destino, ...guardada });
    else chequera.value = null;
  }

  const formato = reactive({ chequera, valor, opciones, enviando, errores, ajuste: fino.ajuste, ajustable });
  const cerrarFormato = () => (chequera.value = null);
  return { formato, abrirFormato, guardarFormato, quitarTodoElAjuste: fino.quitarTodoElAjuste, cerrarFormato };
}
