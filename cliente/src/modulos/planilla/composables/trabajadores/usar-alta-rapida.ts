import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { Puesto } from '../../servicios/puestos.api';
import { apiTrabajadores, type DatosDeAltaRapida, type TrabajadorDeAltaRapida } from '../../servicios/trabajadores.api';
import {
  TOPE_DE_PERSONAS,
  altaRapidaNueva,
  contratoResultante,
  datosDeAltaRapida,
  personaNueva,
  personasPorMandar,
} from './edicion-de-alta-rapida';
import { grupoSugerido } from './referencias-de-trabajadores';
import { usarGeografiaDeLaLista } from './usar-geografia-de-la-lista';
import { usarReferenciasDeTrabajadores } from './usar-referencias-de-trabajadores';

/** La clave que hace que reintentar el mismo lote no dé de alta dos veces a las personas. */
const claveNueva = (): string => crypto.randomUUID();

/** Lo que se dice antes de confirmar el lote: cuántas personas, con qué puesto y desde cuándo. */
function resumenDelLote(cuantas: number, puesto: string, desde: string): string {
  const fecha = formatearFecha(desde);
  const personas = cuantas === 1 ? '1 persona' : `${cuantas} personas`;
  return `Se darán de alta ${personas} con el puesto «${puesto}», desde el ${fecha}. Cada una queda con su contrato y su condición copiada del puesto.`;
}

type Lote = Ref<ReturnType<typeof altaRapidaNueva>>;

/** Agregar y quitar filas de personas; siempre queda al menos una. */
function usarFilasDelLote(edicion: Lote) {
  let siguiente = 2;
  const agregarFila = (): void => {
    const personas = edicion.value.personas;
    if (personas.length < TOPE_DE_PERSONAS) personas.push(personaNueva(siguiente++, personas.at(-1)));
  };
  const quitarFila = (indice: number): void => {
    edicion.value.personas.splice(indice, 1);
    if (!edicion.value.personas.length) agregarFila();
  };
  return { agregarFila, quitarFila };
}

/** Al elegir el puesto se propone el grupo de pago si solo uno se paga con su periodicidad. */
function proponerGrupo(edicion: Lote, referencias: ReturnType<typeof usarReferenciasDeTrabajadores>) {
  return (puestoId: string | null): void => {
    edicion.value.puestoId = puestoId;
    const elegido = referencias.puestos.value.find((p) => p.id === puestoId);
    if (!elegido || edicion.value.grupoDePagoId !== null) return;
    const contexto = { periodicidad: elegido.periodicidad, localidadId: edicion.value.localidadId };
    edicion.value.grupoDePagoId = grupoSugerido(referencias.grupos.value, contexto);
  };
}

/** Un lote vacío que conserva lo común (puesto, grupo, localidad y fecha) para el siguiente. */
const loteSiguiente = (anterior: ReturnType<typeof altaRapidaNueva>) => ({
  ...altaRapidaNueva(),
  puestoId: anterior.puestoId,
  grupoDePagoId: anterior.grupoDePagoId,
  localidadId: anterior.localidadId,
  fechaDeInicio: anterior.fechaDeInicio,
});

/** Con dos o más personas se confirma, diciendo con qué puesto y desde cuándo se dan de alta. */
async function confirmarLote(lote: ReturnType<typeof altaRapidaNueva>, puesto: Puesto | null): Promise<boolean> {
  if (lote.personas.length < 2) return true;
  return usarAvisos().confirmar({
    titulo: 'Dar de alta al grupo',
    mensaje: resumenDelLote(lote.personas.length, puesto?.nombre ?? '', lote.fechaDeInicio),
    textoConfirmar: 'Dar de alta',
  });
}

/** Manda el lote; si el servidor no lo acepta, los errores quedan en sus campos y no hay resultado. */
async function mandarLote(
  enviar: ReturnType<typeof usarFormulario>['enviar'],
  datos: DatosDeAltaRapida,
): Promise<TrabajadorDeAltaRapida[] | null> {
  let alta: TrabajadorDeAltaRapida[] | null = null;
  await enviar(async () => {
    alta = await apiTrabajadores.altaRapida(datos);
  });
  return alta;
}

/** Enviar el lote: quita filas sin tocar, confirma con resumen si son varias y manda con clave de idempotencia. */
function usarEnvioDelLote(edicion: Lote, puesto: Ref<Puesto | null>, agregarFila: () => void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const resultado = ref<TrabajadorDeAltaRapida[] | null>(null);
  let clave = claveNueva();

  /** Quita las filas sin tocar; si no queda ninguna, avisa y deja una fila lista. */
  function hayPersonas(): boolean {
    edicion.value.personas = personasPorMandar(edicion.value);
    if (edicion.value.personas.length) return true;
    errores.value = { personas: 'Escriba al menos una persona.' };
    agregarFila();
    return false;
  }

  async function guardar(): Promise<void> {
    if (!hayPersonas() || !(await confirmarLote(edicion.value, puesto.value))) return;
    const datos = datosDeAltaRapida(edicion.value, { puesto: puesto.value, claveDeIdempotencia: clave });
    resultado.value = await mandarLote(enviar, datos);
    if (resultado.value) avisos.exito('Personas dadas de alta.');
  }

  function otroLote(): void {
    edicion.value = loteSiguiente(edicion.value);
    resultado.value = null;
    clave = claveNueva();
  }

  return { resultado, errores, enviando, guardar, otroLote };
}

/**
 * Dar de alta a varias personas a la vez: lo del lote (localidad, puesto, grupo y fecha) se escribe una vez y cada
 * persona solo pide nombre, sexo y vecindad. Es todo o nada y reintentar no repite el alta.
 */
export function usarAltaRapida() {
  const referencias = usarReferenciasDeTrabajadores();
  const edicion = ref(altaRapidaNueva());
  const puesto = computed(() => referencias.puestos.value.find((p) => p.id === edicion.value.puestoId) ?? null);
  const filas = usarFilasDelLote(edicion);
  const envio = usarEnvioDelLote(edicion, puesto, filas.agregarFila);

  return {
    ...envio,
    ...filas,
    edicion,
    referencias,
    puesto,
    elegirPuesto: proponerGrupo(edicion, referencias),
    geografia: usarGeografiaDeLaLista(() => edicion.value.personas),
    contrato: computed(() => contratoResultante(edicion.value, puesto.value)),
    cargando: referencias.cargando,
  };
}
