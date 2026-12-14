import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { EscalonDeSuspension, TablaDeCifra } from '../../servicios/cifras-de-la-ley.api';
import { resumenDeAlta, type ContextoDeAlta } from './contexto-de-alta';
import {
  cifraCerrada,
  cifraNueva,
  cuerposDeCifra,
  erroresDeCifra,
  escalonesDesde,
  escalonNuevo,
  type EdicionDeCifra,
} from './edicion-de-cifra';
import { enviarCuerpos, SIN_CONTEXTO, traerContexto } from './envio-de-cifras';
import { FORMATEADORES_DE_LA_APP } from './tarjetas-de-cifras';

/** Los escalones de la ventana: agregar, quitar y partir de la escala que rige. */
function usarEscalones(edicion: Ref<EdicionDeCifra>, contexto: Ref<ContextoDeAlta>) {
  /** Parte de la que rige, para cambiar únicamente lo que cambió la ley. */
  function copiarEscalaVigente(): void {
    const vigentes = contexto.value.hoy as EscalonDeSuspension[];
    edicion.value.escalones = vigentes.length ? escalonesDesde(vigentes) : [escalonNuevo()];
  }
  const agregarEscalon = (): void => void edicion.value.escalones.push(escalonNuevo());
  const quitarEscalon = (indice: number): void => void edicion.value.escalones.splice(indice, 1);
  return { copiarEscalaVigente, agregarEscalon, quitarEscalon };
}

interface EstadoDeAlta {
  edicion: Ref<EdicionDeCifra>;
  contexto: Ref<ContextoDeAlta>;
  envio: ReturnType<typeof usarFormulario>;
  avisos: ReturnType<typeof usarAvisos>;
}

/** Revisa lo escrito, pide confirmar con el resumen y envía; `true` si la cifra quedó cargada. */
async function cargar({ edicion, contexto, envio, avisos }: EstadoDeAlta): Promise<boolean> {
  envio.errores.value = erroresDeCifra(edicion.value);
  if (Object.keys(envio.errores.value).length > 0) return false;
  const confirmado = await avisos.confirmar({
    titulo: 'Cargar cifra de la ley',
    mensaje: resumenDeAlta(edicion.value, contexto.value, FORMATEADORES_DE_LA_APP).join('\n\n'),
    textoConfirmar: 'Cargar',
  });
  if (!confirmado) return false;
  const { tabla } = edicion.value;
  const cuerpos = cuerposDeCifra(edicion.value);
  return envio.enviar(() => enviarCuerpos(tabla, cuerpos));
}

/** La ventana de «agregar» de Soporte → Parámetros legales: abre, valida, confirma con resumen y envía. */
export function usarAltaDeCifra(alTerminar: () => Promise<void>) {
  const estado: EstadoDeAlta = {
    edicion: ref<EdicionDeCifra>(cifraCerrada()),
    contexto: ref<ContextoDeAlta>(SIN_CONTEXTO),
    envio: usarFormulario(),
    avisos: usarAvisos(),
  };
  const { edicion, contexto, envio, avisos } = estado;

  async function abrir(tabla: TablaDeCifra): Promise<void> {
    edicion.value = cifraNueva(tabla);
    envio.errores.value = {};
    contexto.value = SIN_CONTEXTO;
    contexto.value = await traerContexto(tabla).catch(() => SIN_CONTEXTO);
  }

  async function guardar(): Promise<void> {
    if (!(await cargar(estado))) return;
    avisos.exito('Cifra cargada. Rige desde la fecha indicada para todas las cuentas.');
    edicion.value.abierta = false;
    await alTerminar();
  }

  const cerrar = (): void => void (edicion.value.abierta = false);
  const { errores, enviando } = envio;
  return { edicion, contexto, errores, enviando, abrir, cerrar, guardar, ...usarEscalones(edicion, contexto) };
}
