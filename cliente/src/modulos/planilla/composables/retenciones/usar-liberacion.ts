import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { apiEmbargos, type ResolucionDeLaOrden } from '../../servicios/embargos.api';
import type { Retencion } from '../../servicios/retenciones.tipos';
import { tituloDeResolucion } from '../embargos/edicion-de-resolucion';
import { ENLACE_A_LA_BANDEJA } from '../embargos/resultado-por-autorizar';

export interface EdicionDeLiberacion {
  linea: Retencion;
  resolucionId: string | null;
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

/** Las resoluciones de la orden que se pueden nombrar, y lo que cada una suelta hoy. */
function usarOpcionesDeResolucion() {
  const resoluciones = ref<ResolucionDeLaOrden[] | null>(null);
  const maximo = ref<string | null>(null);
  const porQueNo = ref<string | null>(null);
  const opciones = computed(() =>
    (resoluciones.value ?? []).map((r) => ({ valor: r.id, texto: tituloDeResolucion(r) })),
  );
  async function preguntar(linea: Retencion, resolucionId: string): Promise<void> {
    maximo.value = porQueNo.value = null;
    try {
      const consulta = { resolucionId, lineaDeReciboId: linea.lineaId };
      maximo.value = (await apiEmbargos.liberable(linea.descuentoId, consulta)).maximo;
    } catch (error) {
      porQueNo.value = error instanceof Error ? error.message : 'No se pudo calcular lo que se puede liberar.';
    }
  }
  return { resoluciones, opciones, maximo, porQueNo, preguntar };
}

/** Solo las que el servidor dice que permiten liberar esa línea. */
async function resolucionesQueSirven({ descuentoId, lineaId }: Retencion): Promise<ResolucionDeLaOrden[]> {
  const [resumen, { resolucionIds }] = await Promise.all([
    apiEmbargos.resoluciones(descuentoId),
    apiEmbargos.queLiberan(descuentoId, lineaId),
  ]);
  return resumen.resoluciones.filter(({ id }) => resolucionIds.includes(id));
}

/** Al elegir la resolución se pregunta cuánto suelta y se propone ese monto. */
function proponerMonto(edicion: Ref<EdicionDeLiberacion | null>, datos: ReturnType<typeof usarOpcionesDeResolucion>) {
  watch(
    () => edicion.value?.resolucionId,
    async (resolucionId) => {
      const actual = edicion.value;
      if (!actual || !resolucionId) return;
      await datos.preguntar(actual.linea, resolucionId);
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

/** Manda la solicitud y muestra lo que el servidor avisa; dice si quedó pedida. */
function usarSolicitud(formulario: ReturnType<typeof usarFormulario>) {
  const avisos = usarAvisos();
  return async (edicion: EdicionDeLiberacion): Promise<boolean> => {
    let pedida: { avisos: { mensaje: string }[] } | undefined;
    const pedir = async () =>
      (pedida = await apiEmbargos.solicitarLiberacion(edicion.linea.descuentoId, cuerpoDe(edicion)));
    if (!(await formulario.enviar(pedir))) return false;
    avisos.exito('Quedó solicitado: otra persona tiene que autorizarlo.', ENLACE_A_LA_BANDEJA);
    for (const aviso of pedida!.avisos) await avisos.confirmar({ titulo: 'Ojo', mensaje: aviso.mensaje });
    return true;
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

  async function abrir(linea: Retencion): Promise<void> {
    errores.value = {};
    datos.resoluciones.value = datos.maximo.value = datos.porQueNo.value = null;
    edicion.value = { linea, resolucionId: null, monto: '', motivo: '' };
    const sirven = await resolucionesQueSirven(linea).catch(() => null);
    if (edicion.value?.linea !== linea) return;
    datos.resoluciones.value = sirven ?? [];
  }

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
