import { computed, ref, type Ref } from 'vue';
import {
  AVISO_DE_MEZCLA,
  faltaParaLigar,
  hayDeOtraCaja,
  ligables,
  mesDeLasVentas,
  mezclaFiadasYContado,
  respuestaDeSi,
  type EleccionDeMes,
  type FacturaQuePregunta,
  type LoElegido,
  type MesDeLasVentas,
  type RespuestaSobreLasVentas,
  type VentasPorLigar,
} from '../utilidades/ventas-anotadas';
import { alternar, respuestaDelDia } from '../utilidades/ventas-del-dia';
import { usarVentasDelDia, type VentasDelDia } from './usar-ventas-del-dia';

export interface Origen {
  /**
   * Las ventas sin factura del cliente (o sin cliente) que se pueden juntar, para «Elegir otras ventas»; con `dia`, trae
   * además las de ese día para la factura del día.
   */
  buscar: (dia?: string) => Promise<VentasPorLigar>;
  /**
   * Registra con la respuesta; lo que falle se dice en la ventana, sin perder lo elegido. Con `desdeElAviso` nadie pulsó
   * «Registrar», así que falta confirmar lo que allí se confirma; `false` deja la ventana abierta.
   */
  responder: (respuesta: RespuestaSobreLasVentas, desdeElAviso: boolean) => Promise<unknown>;
  /** Desde el aviso se contestó «ninguna»: lo que se hubiera elegido antes ya no va. */
  descartar?: () => void;
}

interface Abierta {
  /** `dia` y `elegirDia`: la pregunta y la lista de las ventas pequeñas del día. */
  paso: 'pregunta' | 'elegir' | 'dia' | 'elegirDia';
  /** Se llegó al registrar: solo entonces «no» registra; abierta desde el aviso, solo se cierra. */
  conPregunta: boolean;
  factura: FacturaQuePregunta;
  halladas: VentasPorLigar;
}

const ELEGIBLE_POR_SI_SOLA = ({ ventas }: VentasPorLigar): string[] => {
  const candidatas = ligables(ventas);
  return candidatas.length === 1 ? [candidatas[0]!.ventaId] : [];
};

const mensajeDe = (error: unknown): string => (error instanceof Error ? error.message : 'No se pudo registrar.');

/** Lo que impide ligar con lo elegido. */
function impedimento(abierta: Abierta | null, elegido: LoElegido, meses: MesDeLasVentas): string | null {
  const mezcla = mezclaFiadasYContado(abierta?.halladas.ventas ?? [], elegido.ids);
  return mezcla ? AVISO_DE_MEZCLA : faltaParaLigar(elegido, meses);
}

/** El valor de cada cosa elegida, para las reglas sin Vue. */
const leido = (de: { [Clave in keyof LoElegido]-?: Readonly<Ref<LoElegido[Clave]>> }): LoElegido => ({
  ...{ ids: de.ids.value, mes: de.mes.value, motivo: de.motivo.value },
  ...{ hayQueElegir: de.hayQueElegir.value, deOtraCaja: de.deOtraCaja.value },
});

/** Lo que la ventana dice de un rechazo y la venta que manda a abrir, si la dice. */
function usarRechazo() {
  const error = ref<string | null>(null);
  const ventaPorAbrir = ref<string | null>(null);
  const olvidar = (): void => {
    error.value = null;
    ventaPorAbrir.value = null;
  };
  return { error, ventaPorAbrir, olvidar };
}

/** Lo que se elige en la ventana y lo que se deriva de ello. */
function usarEleccion() {
  const abierta = ref<Abierta | null>(null);
  const ids = ref<string[]>([]);
  const mes = ref<EleccionDeMes>('corresponde');
  const motivo = ref('');
  const hayQueElegir = ref(false);
  const rechazo = usarRechazo();
  const meses = computed(() => {
    if (!abierta.value) return null;
    return mesDeLasVentas(abierta.value.halladas.ventas, ids.value, abierta.value.factura.fecha);
  });
  const deOtraCaja = computed(() => hayDeOtraCaja(abierta.value?.halladas.ventas ?? [], ids.value));
  const loElegido = () => leido({ ids, mes, motivo, hayQueElegir, deOtraCaja });
  const falta = computed(() => impedimento(abierta.value, loElegido(), meses.value));

  function empezar(nueva: Abierta, elegidas: string[]): void {
    abierta.value = nueva;
    ids.value = elegidas;
    mes.value = 'corresponde';
    motivo.value = '';
    hayQueElegir.value = false;
    rechazo.olvidar();
  }

  const elegido = { abierta, ids, mes, motivo, hayQueElegir, deOtraCaja };
  return { ...elegido, ...rechazo, meses, falta, loElegido, empezar };
}

type Eleccion = ReturnType<typeof usarEleccion>;

/** Con servicios el sistema no propone el mes: se quita «como corresponde» y se elige. */
function anotarRechazo(eleccion: Eleccion, error: unknown): void {
  eleccion.error.value = mensajeDe(error);
  eleccion.ventaPorAbrir.value = (error as { detalles?: { ventaId?: string } })?.detalles?.ventaId ?? null;
  if ((error as { codigo?: string })?.codigo !== 'mes_del_impuesto_por_elegir') return;
  eleccion.hayQueElegir.value = true;
  eleccion.mes.value = '';
}

function usarContestar(eleccion: Eleccion, origen: Origen) {
  const enviando = ref(false);
  async function contestar(respuesta: RespuestaSobreLasVentas): Promise<void> {
    if (enviando.value) return;
    enviando.value = true;
    eleccion.olvidar();
    try {
      const desdeElAviso = !eleccion.abierta.value?.conPregunta;
      if ((await origen.responder(respuesta, desdeElAviso)) !== false) eleccion.abierta.value = null;
    } catch (error) {
      anotarRechazo(eleccion, error);
    } finally {
      enviando.value = false;
    }
  }
  const cerrar = (): void => {
    if (enviando.value) return;
    eleccion.abierta.value = null;
    eleccion.error.value = null;
  };
  return { enviando, contestar, cerrar };
}

function usarListaDeOtras(eleccion: Eleccion, origen: Origen) {
  const buscando = ref(false);
  async function traer(factura: FacturaQuePregunta, conPregunta: boolean, marcadas: string[] = []): Promise<void> {
    buscando.value = true;
    eleccion.error.value = null;
    try {
      const halladas = await origen.buscar();
      const siguen = ligables(halladas.ventas).filter(({ ventaId }) => marcadas.includes(ventaId));
      eleccion.empezar(
        { paso: 'elegir', conPregunta, factura, halladas },
        siguen.map(({ ventaId }) => ventaId),
      );
    } catch (error) {
      eleccion.error.value = mensajeDe(error);
    } finally {
      buscando.value = false;
    }
  }
  return { buscando, traer };
}

type Contestar = ReturnType<typeof usarContestar>['contestar'];

/** Las dos salidas de «sí»: la de la venta de siempre y la de las ventas del día. */
function usarRespuestas(eleccion: Eleccion, delDia: VentasDelDia, contestar: Contestar) {
  const si = () =>
    eleccion.falta.value ? undefined : contestar(respuestaDeSi(eleccion.loElegido(), eleccion.meses.value));
  const siDelDia = () => (delDia.falta.value ? undefined : contestar(respuestaDelDia(delDia.marcado.value)));
  /** En la pregunta del día, escoger una venta suelta vuelve a la respuesta de siempre. */
  function opcionDelDia(valor: string): void {
    delDia.elegir(valor);
    eleccion.ids.value = valor.startsWith('venta:') ? [valor.slice('venta:'.length)] : [];
    eleccion.mes.value = 'corresponde';
  }
  return { si, siDelDia, opcionDelDia };
}

/** Lo del día ya no tiene nada marcado (la respuesta del servidor era de antes): queda la pregunta de siempre. */
async function preguntarPorElDia(eleccion: Eleccion, delDia: VentasDelDia, halladas: VentasPorLigar): Promise<void> {
  await delDia.abrir(eleccion.abierta.value!.factura, halladas);
  const sinNada = !delDia.fallo.value && !delDia.grupos.value.length && !delDia.resumen.value?.deOtraCaja;
  if (!sinNada || eleccion.abierta.value?.paso !== 'dia') return;
  eleccion.abierta.value = { ...eleccion.abierta.value, paso: 'pregunta' };
  eleccion.ids.value = ELEGIBLE_POR_SI_SOLA(halladas);
}

function abrirPregunta(eleccion: Eleccion, delDia: VentasDelDia) {
  return (halladas: VentasPorLigar, factura: FacturaQuePregunta): void => {
    const conElDia = !!halladas.delDia?.cuantas;
    const paso = conElDia ? 'dia' : 'pregunta';
    const elegidas = conElDia ? [] : ELEGIBLE_POR_SI_SOLA(halladas);
    eleccion.empezar({ paso, conPregunta: true, factura, halladas }, elegidas);
    if (conElDia) void preguntarPorElDia(eleccion, delDia, halladas);
  };
}

/**
 * Lo elegido desde el aviso que el servidor rechazó al registrar: se abre la lista con ello marcado y el motivo, para
 * corregirlo.
 */
const corregirLoElegido =
  (eleccion: Eleccion) =>
  (abierta: Pick<Abierta, 'factura' | 'halladas'>, ids: string[], error: unknown): void => {
    eleccion.empezar({ paso: 'elegir', conPregunta: false, ...abierta }, ids);
    anotarRechazo(eleccion, error);
  };

/** «No»: si salió al registrar, es otra venta; abierta desde el aviso, se cierra sin nada elegido. */
const decirQueNo =
  (eleccion: Eleccion, origen: Origen, { contestar, cerrar }: ReturnType<typeof usarContestar>) =>
  () => {
    if (eleccion.abierta.value?.conPregunta) return contestar({ esOtraVenta: true });
    origen.descartar?.();
    cerrar();
  };

/** El estado de la ventana «¿Es la factura de la venta…?»: la pregunta, elegir otras, el día y el mes del impuesto. */
export function usarPreguntaDeVenta(origen: Origen) {
  const eleccion = usarEleccion();
  const delDia = usarVentasDelDia((dia) => origen.buscar(dia));
  const { buscando, traer } = usarListaDeOtras(eleccion, origen);
  const contestacion = usarContestar(eleccion, origen);
  const { enviando, contestar, cerrar } = contestacion;
  const { abierta, ids } = eleccion;

  return {
    ...eleccion,
    ...usarRespuestas(eleccion, delDia, contestar),
    delDia,
    buscando,
    enviando,
    preguntar: abrirPregunta(eleccion, delDia),
    elegir: (factura: FacturaQuePregunta, marcadas?: string[]) => traer(factura, false, marcadas),
    corregir: corregirLoElegido(eleccion),
    elegirOtras: () => traer(abierta.value!.factura, true),
    elegirDelDia: () => (abierta.value = { ...abierta.value!, paso: 'elegirDia' }),
    volverAlDia: () => (delDia.volver(), (abierta.value = { ...abierta.value!, paso: 'dia' })),
    escoger: (ventaId: string) => (ids.value = [ventaId]),
    no: decirQueNo(eleccion, origen, contestacion),
    cerrar,
    marcar: (ventaId: string) => (ids.value = alternar(ids.value, ventaId)),
  };
}

export type PreguntaDeVenta = ReturnType<typeof usarPreguntaDeVenta>;
