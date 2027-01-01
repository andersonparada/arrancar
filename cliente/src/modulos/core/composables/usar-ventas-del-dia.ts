import { computed, ref, type Ref } from 'vue';
import { ligables, type FacturaQuePregunta, type VentasPorLigar } from '../utilidades/ventas-anotadas';
import {
  alternar,
  diasDe,
  ERROR_AL_CARGAR,
  establecimientoPropuesto,
  establecimientosDe,
  faltaDeLoMarcado,
  juntarLoDelDia,
  marcadasDelEstablecimiento,
  sumaDe,
  type LoDelDia,
  type LoMarcado,
  type VentaElegible,
} from '../utilidades/ventas-del-dia';

export type BuscarElDia = (dia: string) => Promise<VentasPorLigar>;

/** La factura, lo que el servidor dijo del día y las ventas sueltas que también podrían ser las de ella. */
function usarLoHallado() {
  const factura = ref<FacturaQuePregunta>({ totalCentavos: 0, fecha: '' });
  const resumen = ref<LoDelDia | null>(null);
  const halladas = ref<VentasPorLigar['ventas']>([]);
  const ventas = ref<VentaElegible[]>([]);
  /** Lo que el servidor dijo de cada día sumado, por día. */
  const otros = ref<Record<string, LoDelDia>>({});
  /** El día anterior que la pregunta propuso sola; nulo si es el de la factura o se escogió a mano. */
  const propuesto = ref<string | null>(null);
  const deTodos = computed(() => resumen.value && juntarLoDelDia(resumen.value, Object.values(otros.value)));
  /** Una venta que es toda la del día no se ofrece dos veces. */
  const sueltas = computed(() => {
    const solas = (resumen.value?.cuantas ?? 0) <= 1 ? new Set(ventas.value.map(({ ventaId }) => ventaId)) : new Set();
    return ligables(halladas.value).filter(({ ventaId }) => !solas.has(ventaId));
  });
  return { factura, resumen, halladas, ventas, sueltas, otros, propuesto, deTodos };
}

type Hallado = ReturnType<typeof usarLoHallado>;

/** Qué se contesta: un establecimiento (`grupo:…`), una venta suelta (`venta:…`) o nada todavía. */
function usarMarcas(hallado: Hallado) {
  const ids = ref<string[]>([]);
  const eleccion = ref('');
  const motivo = ref('');
  const grupos = computed(() => establecimientosDe(hallado.ventas.value));
  const grupo = computed(() => grupos.value.find(({ clave }) => `grupo:${clave}` === eleccion.value) ?? null);

  function elegir(valor: string): void {
    eleccion.value = valor;
    ids.value = [...(grupo.value?.ids ?? [])];
  }
  function proponer(): void {
    const { factura, sueltas } = hallado;
    const propuesto = establecimientoPropuesto(grupos.value, factura.value.totalCentavos, sueltas.value.length > 0);
    elegir(propuesto ? `grupo:${propuesto.clave}` : '');
  }
  const marcar = (ventaId: string) => (ids.value = alternar(ids.value, ventaId));
  return { ids, eleccion, motivo, grupos, grupo, elegir, proponer, marcar };
}

type Marcas = ReturnType<typeof usarMarcas>;

/** La lista no es la del día pedido: no queda nada que contestar con ella. */
function vaciar(hallado: Hallado, marcas: Marcas): void {
  hallado.ventas.value = [];
  hallado.resumen.value = null;
  hallado.otros.value = {};
  marcas.elegir('');
}

/** El establecimiento de lo que ya está escogido; sin nada, el de la factura si esas ventas lo tienen. */
function establecimientoEscogido(hallado: Hallado, marcas: Marcas, nuevas: VentaElegible[]): string | null {
  const marcada = hallado.ventas.value.find(({ ventaId }) => marcas.ids.value.includes(ventaId));
  if (marcas.grupo.value) return marcas.grupo.value.clave;
  if (marcada) return marcada.localidadId ?? '';
  const deLaFactura = hallado.factura.value.localidadId;
  return nuevas.some(({ localidadId }) => localidadId === deLaFactura) ? (deLaFactura ?? null) : null;
}

/** Pone en la lista lo traído de un día. */
function recibir(hallado: Hallado, marcas: Marcas, traido: { dia: string; delDia: LoDelDia | null; sumar: boolean }) {
  const { dia, delDia, sumar } = traido;
  const nuevas = (delDia?.ventas ?? []).map((venta) => ({ ...venta, dia }));
  if (!sumar) {
    hallado.ventas.value = nuevas;
    hallado.otros.value = {};
    hallado.resumen.value = delDia;
    return marcas.proponer();
  }
  const clave = establecimientoEscogido(hallado, marcas, nuevas);
  hallado.ventas.value = [...hallado.ventas.value.filter((venta) => venta.dia !== dia), ...nuevas];
  if (delDia && dia === hallado.resumen.value?.dia) hallado.resumen.value = delDia;
  else if (delDia) hallado.otros.value = { ...hallado.otros.value, [dia]: delDia };
  marcas.ids.value = [...new Set([...marcas.ids.value, ...marcadasDelEstablecimiento(nuevas, clave)])];
}

/** Lo que todavía venga en camino ya no se usa. */
function usarTurnoDeCargas() {
  const cargando = ref(false);
  const fallo = ref<string | null>(null);
  let ultima = 0;
  const empezar = () => {
    [cargando.value, fallo.value] = [true, null];
    return ++ultima;
  };
  function descartar(): void {
    ultima += 1;
    [cargando.value, fallo.value] = [false, null];
  }
  return { cargando, fallo, empezar, descartar, vigente: (propia: number) => propia === ultima };
}

/** Trae las ventas de un día: en vez de las que había o, con `sumar`, junto a ellas. */
function usarCargaDelDia(hallado: Hallado, marcas: Marcas, buscar: BuscarElDia) {
  const { cargando, fallo, empezar, descartar, vigente } = usarTurnoDeCargas();
  let pedido = { dia: '', sumar: false };

  async function cargar(dia: string, sumar = false): Promise<void> {
    const propia = empezar();
    pedido = { dia, sumar };
    try {
      const traidas = await buscar(dia);
      if (vigente(propia)) recibir(hallado, marcas, { dia, delDia: traidas.delDia, sumar });
    } catch {
      if (!vigente(propia)) return;
      fallo.value = ERROR_AL_CARGAR;
      if (!sumar) vaciar(hallado, marcas);
    } finally {
      if (vigente(propia)) cargando.value = false;
    }
  }
  const reintentar = () => cargar(pedido.dia, pedido.sumar);
  return { cargando, fallo, cargar, descartar, reintentar };
}

/** Lo que se deriva de lo marcado: qué falta, cuánto suma y de qué días es. */
function usarLoMarcado(hallado: Hallado, marcas: Marcas, cargando: Ref<boolean>) {
  const marcado = computed<LoMarcado>(() => ({
    ...{ ventas: hallado.ventas.value, ids: marcas.ids.value, motivo: marcas.motivo.value },
    totalCentavos: hallado.factura.value.totalCentavos,
    deOtraCaja: (hallado.deTodos.value?.deOtraCaja ?? 0) > 0,
  }));
  const falta = computed(() => (cargando.value ? 'Cargando las ventas.' : faltaDeLoMarcado(marcado.value)));
  const suma = computed(() => sumaDe(marcado.value.ventas, marcado.value.ids));
  const dias = computed(() => diasDe(marcado.value.ventas, marcado.value.ids));
  /** El «Sí» de la pregunta es solo para lo que cuadra; lo demás se revisa eligiendo. */
  const cuadra = computed(() => !falta.value && suma.value === hallado.factura.value.totalCentavos);
  return { marcado, falta, suma, dias, cuadra };
}

/** Deja todo como al empezar a preguntar por una factura; el día es el que dijo el servidor. */
function empezarPregunta(
  hallado: Hallado,
  marcas: Marcas,
  { factura, halladas }: { factura: FacturaQuePregunta; halladas: VentasPorLigar },
): string {
  const { dia } = halladas.delDia!;
  hallado.factura.value = factura;
  hallado.halladas.value = halladas.ventas;
  hallado.resumen.value = halladas.delDia;
  hallado.ventas.value = [];
  hallado.otros.value = {};
  hallado.propuesto.value = dia < factura.fecha ? dia : null;
  marcas.motivo.value = '';
  marcas.elegir('');
  return dia;
}

/** El día que se pregunta: abrirlo, cambiarlo y volver a él. */
function usarElDia(hallado: Hallado, marcas: Marcas, carga: ReturnType<typeof usarCargaDelDia>) {
  const dia = ref('');

  function abrir(factura: FacturaQuePregunta, halladas: VentasPorLigar): Promise<void> {
    dia.value = empezarPregunta(hallado, marcas, { factura, halladas });
    return carga.cargar(dia.value);
  }
  function cambiarDia(nuevo: string): void {
    if (!nuevo || nuevo > hallado.factura.value.fecha) return;
    dia.value = nuevo;
    hallado.propuesto.value = null;
    void carga.cargar(nuevo);
  }
  /** De «Elegir las ventas» a la pregunta, que habla de las de un día: se deshace lo cambiado allí. */
  function volver(): void {
    carga.descartar();
    hallado.ventas.value = hallado.ventas.value.filter((venta) => venta.dia === dia.value);
    hallado.otros.value = {};
    marcas.motivo.value = '';
    marcas.elegir(marcas.eleccion.value);
  }
  return { dia, abrir, cambiarDia, volver };
}

/** La factura del día: de qué día son las ventas, cuáles van marcadas y si se pueden usar. */
export function usarVentasDelDia(buscar: BuscarElDia) {
  const hallado = usarLoHallado();
  const marcas = usarMarcas(hallado);
  const carga = usarCargaDelDia(hallado, marcas, buscar);
  const derivado = usarLoMarcado(hallado, marcas, carga.cargando);
  return { ...hallado, ...marcas, ...carga, ...derivado, ...usarElDia(hallado, marcas, carga) };
}

export type VentasDelDia = ReturnType<typeof usarVentasDelDia>;
