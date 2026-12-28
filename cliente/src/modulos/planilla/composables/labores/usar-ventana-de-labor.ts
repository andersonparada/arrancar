import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiLabores } from '../../servicios/labores.api';
import type { Labor } from '../../servicios/labores.tipos';
import { enumerar } from './enumerar';
import { datosDeLabor, edicionDeLabor, edicionDeLaborNueva, type EdicionDeLabor } from './edicion-de-labor';
import { opcionesDeDestino } from './opciones-de-labor';
import {
  destinosFueraDelCampo,
  preguntaDeLaLabor,
  problemasDeLaPregunta,
  SIN_PREGUNTA,
  type PreguntaDeLaLabor,
} from './pregunta-de-trabajo';
import { usarEnlaces } from './usar-enlaces';

const guardar = ({ id }: EdicionDeLabor, datos: ReturnType<typeof datosDeLabor>) =>
  id ? apiLabores.actualizar(id, datos) : apiLabores.crear(datos);

function avisarGuardada(nueva: boolean, { diasSinSiembra = [] }: Labor): void {
  if (diasSinSiembra.length === 0) return usarAvisos().exito(nueva ? 'Labor creada.' : 'Labor actualizada.');
  const fechas = enumerar(diasSinSiembra.map((fecha) => formatearFecha(fecha)));
  usarAvisos().exito(`Listo. Los días ya anotados no cambian solos: abra ${fechas} y elija la siembra.`);
}

/** Lo que se pregunta de la labor en edición; se vuelve a leer cada vez que se abre la ventana. */
function usarPregunta(edicion: Ref<EdicionDeLabor | null>, conGanado: boolean) {
  const { enlaces, cargar } = usarEnlaces();
  let leyendo = Promise.resolve();
  const pregunta = computed(() =>
    edicion.value ? preguntaDeLaLabor(enlaces.value, edicion.value, conGanado) : SIN_PREGUNTA,
  );
  return { pregunta, releer: () => (leyendo = cargar()), leidos: () => leyendo };
}

/** Lo que se ofrece como destino: el selector de siempre y el de lo que no es del campo. */
function opcionesDeLaVentana({ moduloActivo }: ReturnType<typeof usarSesion>) {
  return {
    destinos: opcionesDeDestino(moduloActivo('cultivos'), moduloActivo('ganaderia')),
    fuera: destinosFueraDelCampo(moduloActivo('ganaderia')),
  };
}

type Formulario = ReturnType<typeof usarFormulario>;

/** Revisa la pregunta, guarda y avisa; devuelve la labor guardada, o nulo si algo falta o falló. */
async function guardarLabor(
  actual: EdicionDeLabor,
  pregunta: PreguntaDeLaLabor,
  { errores, enviar }: Formulario,
): Promise<Labor | null> {
  errores.value = problemasDeLaPregunta(actual, pregunta);
  if (Object.keys(errores.value).length > 0) return null;
  let guardada: Labor | null = null;
  const aceptada = await enviar(async () => {
    guardada = await guardar(actual, datosDeLabor(actual, pregunta));
  });
  if (aceptada && guardada) avisarGuardada(!actual.id, guardada);
  return aceptada ? guardada : null;
}

/** La ventana de una labor nueva o que se corrige. */
export function usarVentanaDeLabor(alGuardar: (labor: Labor) => unknown) {
  const edicion = ref<EdicionDeLabor | null>(null);
  const formulario = usarFormulario();
  const { enviando, errores } = formulario;
  const sesion = usarSesion();
  const conGanado = sesion.moduloActivo('ganaderia');
  const opciones = opcionesDeLaVentana(sesion);
  const { pregunta, releer, leidos } = usarPregunta(edicion, conGanado);

  function abrir(labor: Labor | null): void {
    errores.value = {};
    edicion.value = labor ? edicionDeLabor(labor, conGanado) : edicionDeLaborNueva();
    void releer();
  }

  async function enviarLabor(): Promise<void> {
    const actual = edicion.value;
    if (!actual) return;
    await leidos();
    const guardada = await guardarLabor(actual, pregunta.value, formulario);
    if (!guardada) return;
    edicion.value = null;
    await alGuardar(guardada);
  }

  const cerrar = () => (edicion.value = null);
  return { edicion, enviando, errores, ...opciones, pregunta, abrir, guardar: enviarLabor, cerrar };
}

export type VentanaDeLaborEnUso = ReturnType<typeof usarVentanaDeLabor>;
