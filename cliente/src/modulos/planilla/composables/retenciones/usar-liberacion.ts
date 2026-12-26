import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { apiEmbargos, type ResolucionDeLaOrden } from '../../servicios/embargos.api';
import type { Retencion } from '../../servicios/retenciones.tipos';
import { tituloDeResolucion } from '../embargos/edicion-de-resolucion';
import type { TrasladoPosible } from '../../servicios/embargos.tipos';
import { ENLACE_A_LA_BANDEJA } from '../embargos/resultado-por-autorizar';
import { NO_SE_PUEDE_PASAR, trasladoElegido, trasladosDe } from './traslado-de-lo-retenido';

export interface EdicionDeLiberacion {
  linea: Retencion;
  resolucionId: string | null;
  /** La orden que recibe el dinero, si la resolución favorece a otra. */
  ordenDestinoId: string | null;
  monto: string;
  motivo: string;
}

export function erroresDeLiberacion({ resolucionId, monto, motivo }: EdicionDeLiberacion): Record<string, string> {
  const largo = motivo.trim().length;
  return {
    ...(resolucionId ? {} : { resolucionId: 'Elija la resolución que manda entregarlo.' }),
    ...(Number(sinMiles(monto)) > 0 ? {} : { monto: 'Escriba cuánto.' }),
    ...(largo >= 10 && largo <= 300 ? {} : { motivo: 'Escriba el motivo (de 10 a 300 letras).' }),
  };
}

/** Lo que la ventana va preguntando al servidor. */
function usarLoConsultado() {
  const resoluciones = ref<ResolucionDeLaOrden[] | null>(null);
  const traslados = ref<TrasladoPosible[]>([]);
  const maximo = ref<string | null>(null);
  const porQueNo = ref<string | null>(null);
  const limpiar = (): void => {
    resoluciones.value = maximo.value = porQueNo.value = null;
    traslados.value = [];
  };
  return { resoluciones, traslados, maximo, porQueNo, limpiar };
}

/** Las resoluciones de la orden que se pueden nombrar, y lo que cada una suelta o pasa hoy. */
function usarOpcionesDeResolucion() {
  const { resoluciones, traslados, maximo, porQueNo, limpiar } = usarLoConsultado();
  const opciones = computed(() =>
    (resoluciones.value ?? []).map((r) => ({ valor: r.id, texto: tituloDeResolucion(r) })),
  );

  async function preguntarLiberable(linea: Retencion, resolucionId: string): Promise<void> {
    try {
      const consulta = { resolucionId, lineaDeReciboId: linea.lineaId };
      maximo.value = (await apiEmbargos.liberable(linea.descuentoId, consulta)).maximo;
    } catch (error) {
      porQueNo.value = error instanceof Error ? error.message : 'No se pudo calcular lo que se puede liberar.';
    }
  }

  /** Si la resolución favorece a otra orden, el máximo ya vino con ella; si no, se pregunta lo que libera. */
  async function preguntar(edicion: EdicionDeLiberacion): Promise<void> {
    maximo.value = porQueNo.value = null;
    const posibles = trasladosDe(traslados.value, edicion.resolucionId);
    const destino = trasladoElegido(posibles, edicion.ordenDestinoId);
    edicion.ordenDestinoId = destino?.ordenDestinoId ?? null;
    if (!destino) return preguntarLiberable(edicion.linea, edicion.resolucionId!);
    maximo.value = destino.maximo;
    if (destino.maximo === null) porQueNo.value = NO_SE_PUEDE_PASAR;
  }

  return { resoluciones, traslados, opciones, maximo, porQueNo, preguntar, limpiar };
}

/** Las que el servidor dice que permiten liberar esa línea o pasarla a otra orden. */
async function resolucionesQueSirven({ descuentoId, lineaId }: Retencion) {
  const [resumen, { resolucionIds }, traslados] = await Promise.all([
    apiEmbargos.resoluciones(descuentoId),
    apiEmbargos.queLiberan(descuentoId, lineaId),
    apiEmbargos.reasignable(descuentoId, lineaId),
  ]);
  const sirven = new Set([...resolucionIds, ...traslados.map(({ resolucionId }) => resolucionId)]);
  return { resoluciones: resumen.resoluciones.filter(({ id }) => sirven.has(id)), traslados };
}

/** Al elegir la resolución o la orden que recibe se sabe cuánto y se propone ese monto. */
function proponerMonto(edicion: Ref<EdicionDeLiberacion | null>, datos: ReturnType<typeof usarOpcionesDeResolucion>) {
  watch(
    () => [edicion.value?.resolucionId, edicion.value?.ordenDestinoId],
    async () => {
      const actual = edicion.value;
      if (!actual?.resolucionId) return;
      await datos.preguntar(actual);
      if (datos.maximo.value !== null && Number(datos.maximo.value) > 0) actual.monto = datos.maximo.value;
    },
  );
}

const cuerpoDe = ({ resolucionId, linea, monto, motivo }: EdicionDeLiberacion) => ({
  resolucionId: resolucionId!,
  lineaDeReciboId: linea.lineaId,
  monto: sinMiles(monto),
  motivo: motivo.trim(),
});

/** Libera para la misma orden o pide pasarlo a la otra; devuelve lo que el servidor avisa. */
async function pedir(edicion: EdicionDeLiberacion): Promise<{ mensaje: string }[]> {
  const { ordenDestinoId, linea } = edicion;
  if (!ordenDestinoId) return (await apiEmbargos.solicitarLiberacion(linea.descuentoId, cuerpoDe(edicion))).avisos;
  await apiEmbargos.solicitarReasignacion(linea.descuentoId, { ...cuerpoDe(edicion), ordenDestinoId });
  return [];
}

/** Manda la solicitud y muestra lo que el servidor avisa; dice si quedó pedida. */
function usarSolicitud(formulario: ReturnType<typeof usarFormulario>) {
  const avisos = usarAvisos();
  return async (edicion: EdicionDeLiberacion): Promise<boolean> => {
    let avisados: { mensaje: string }[] = [];
    if (!(await formulario.enviar(async () => (avisados = await pedir(edicion))))) return false;
    avisos.exito('Quedó solicitado: otra persona tiene que autorizarlo.', ENLACE_A_LA_BANDEJA);
    for (const aviso of avisados) await avisos.confirmar({ titulo: 'Ojo', mensaje: aviso.mensaje });
    return true;
  };
}

/** Abre la ventana y trae las resoluciones que sirven; descarta lo que llegue de una ventana ya cerrada. */
function usarApertura(
  edicion: Ref<EdicionDeLiberacion | null>,
  datos: ReturnType<typeof usarOpcionesDeResolucion>,
  errores: Ref<Record<string, string>>,
) {
  return async (linea: Retencion): Promise<void> => {
    errores.value = {};
    datos.limpiar();
    edicion.value = { linea, resolucionId: null, ordenDestinoId: null, monto: '', motivo: '' };
    const sirven = await resolucionesQueSirven(linea).catch(() => null);
    if (edicion.value?.linea !== linea) return;
    datos.resoluciones.value = sirven?.resoluciones ?? [];
    datos.traslados.value = sirven?.traslados ?? [];
  };
}

/** Pedir que se libere lo frenado de un período; lo autoriza otra persona. */
export function usarLiberacion(alTerminar: () => Promise<void>) {
  const formulario = usarFormulario();
  const { enviando, errores } = formulario;
  const datos = usarOpcionesDeResolucion();
  const edicion = ref<EdicionDeLiberacion | null>(null);
  const solicitar = usarSolicitud(formulario);
  proponerMonto(edicion, datos);

  const abrir = usarApertura(edicion, datos, errores);

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    if (!actual || enviando.value) return;
    errores.value = erroresDeLiberacion(actual);
    if (Object.keys(errores.value).length || !(await solicitar(actual))) return;
    edicion.value = null;
    await alTerminar();
  }

  return { edicion, errores, enviando, ...datos, abrir, cerrar: () => void (edicion.value = null), guardar };
}
