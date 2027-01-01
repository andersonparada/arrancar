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

export interface Origen {
  /** Las ventas sin factura del cliente (o sin cliente) que se pueden juntar, para «Elegir otras ventas». */
  buscar: () => Promise<VentasPorLigar>;
  /**
   * Registra con la respuesta; lo que falle se dice en la ventana, sin perder lo elegido. Con `desdeElAviso` nadie pulsó
   * «Registrar», así que falta confirmar lo que allí se confirma; `false` deja la ventana abierta.
   */
  responder: (respuesta: RespuestaSobreLasVentas, desdeElAviso: boolean) => Promise<unknown>;
}

interface Abierta {
  paso: 'pregunta' | 'elegir';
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

/** Lo que se elige en la ventana y lo que se deriva de ello. */
function usarEleccion() {
  const abierta = ref<Abierta | null>(null);
  const ids = ref<string[]>([]);
  const mes = ref<EleccionDeMes>('corresponde');
  const motivo = ref('');
  const hayQueElegir = ref(false);
  const error = ref<string | null>(null);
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
    error.value = null;
  }

  return { abierta, ids, mes, motivo, hayQueElegir, deOtraCaja, error, meses, falta, loElegido, empezar };
}

type Eleccion = ReturnType<typeof usarEleccion>;

/** Con servicios el sistema no propone el mes: se quita «como corresponde» y se elige. */
function anotarRechazo(eleccion: Eleccion, error: unknown): void {
  eleccion.error.value = mensajeDe(error);
  if ((error as { codigo?: string })?.codigo !== 'mes_del_impuesto_por_elegir') return;
  eleccion.hayQueElegir.value = true;
  eleccion.mes.value = '';
}

function usarContestar(eleccion: Eleccion, origen: Origen) {
  const enviando = ref(false);
  async function contestar(respuesta: RespuestaSobreLasVentas): Promise<void> {
    if (enviando.value) return;
    enviando.value = true;
    eleccion.error.value = null;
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
  async function traer(factura: FacturaQuePregunta, conPregunta: boolean): Promise<void> {
    buscando.value = true;
    eleccion.error.value = null;
    try {
      const halladas = await origen.buscar();
      eleccion.empezar({ paso: 'elegir', conPregunta, factura, halladas }, []);
    } catch (error) {
      eleccion.error.value = mensajeDe(error);
    } finally {
      buscando.value = false;
    }
  }
  return { buscando, traer };
}

/** El estado de la ventana «¿Es la factura de la venta…?»: la pregunta, elegir otras y el mes del impuesto. */
export function usarPreguntaDeVenta(origen: Origen) {
  const eleccion = usarEleccion();
  const { buscando, traer } = usarListaDeOtras(eleccion, origen);
  const { enviando, contestar, cerrar } = usarContestar(eleccion, origen);
  const { abierta, ids, falta, meses } = eleccion;

  return {
    ...eleccion,
    buscando,
    enviando,
    preguntar: (halladas: VentasPorLigar, factura: FacturaQuePregunta) =>
      eleccion.empezar({ paso: 'pregunta', conPregunta: true, factura, halladas }, ELEGIBLE_POR_SI_SOLA(halladas)),
    elegir: (factura: FacturaQuePregunta) => traer(factura, false),
    elegirOtras: () => traer(abierta.value!.factura, true),
    escoger: (ventaId: string) => (ids.value = [ventaId]),
    si: () => (falta.value ? undefined : contestar(respuestaDeSi(eleccion.loElegido(), meses.value))),
    no: () => (abierta.value?.conPregunta ? contestar({ esOtraVenta: true }) : cerrar()),
    cerrar,
    marcar: (ventaId: string) => {
      const ya = ids.value.includes(ventaId);
      ids.value = ya ? ids.value.filter((id) => id !== ventaId) : [...ids.value, ventaId];
    },
  };
}

export type PreguntaDeVenta = ReturnType<typeof usarPreguntaDeVenta>;
