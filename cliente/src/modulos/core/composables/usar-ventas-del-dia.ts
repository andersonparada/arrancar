import { computed, ref, type Ref } from 'vue';
import { ligables, type FacturaQuePregunta, type VentasPorLigar } from '../utilidades/ventas-anotadas';
import {
  alternar,
  diasDe,
  establecimientoPropuesto,
  establecimientosDe,
  faltaDeLoMarcado,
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
  /** Una venta que es toda la del día no se ofrece dos veces. */
  const sueltas = computed(() => {
    const solas = (resumen.value?.cuantas ?? 0) <= 1 ? new Set(ventas.value.map(({ ventaId }) => ventaId)) : new Set();
    return ligables(halladas.value).filter(({ ventaId }) => !solas.has(ventaId));
  });
  return { factura, resumen, halladas, ventas, sueltas };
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
  marcas.elegir('');
}

/** Pone en la lista lo traído de un día. */
function recibir(hallado: Hallado, marcas: Marcas, traido: { dia: string; delDia: LoDelDia | null; sumar: boolean }) {
  const { dia, delDia, sumar } = traido;
  const nuevas = (delDia?.ventas ?? []).map((venta) => ({ ...venta, dia }));
  const antes = sumar ? hallado.ventas.value.filter((venta) => venta.dia !== dia) : [];
  hallado.ventas.value = [...antes, ...nuevas];
  if (!sumar) {
    hallado.resumen.value = delDia;
    return marcas.proponer();
  }
  const marcadas = nuevas.filter(({ marcada }) => marcada).map(({ ventaId }) => ventaId);
  marcas.ids.value = [...new Set([...marcas.ids.value, ...marcadas])];
}

/** Trae las ventas de un día: en vez de las que había o, con `sumar`, junto a ellas. */
function usarCargaDelDia(hallado: Hallado, marcas: Marcas, buscar: BuscarElDia) {
  const cargando = ref(false);
  const fallo = ref<string | null>(null);
  let ultima = 0;

  async function cargar(dia: string, sumar = false): Promise<void> {
    const propia = ++ultima;
    [cargando.value, fallo.value] = [true, null];
    try {
      const traidas = await buscar(dia);
      if (propia === ultima) recibir(hallado, marcas, { dia, delDia: traidas.delDia, sumar });
    } catch (error) {
      if (propia !== ultima) return;
      fallo.value = error instanceof Error ? error.message : 'No se pudieron traer las ventas.';
      if (!sumar) vaciar(hallado, marcas);
    } finally {
      if (propia === ultima) cargando.value = false;
    }
  }
  /** Lo que todavía venga en camino ya no se usa. */
  function descartar(): void {
    ultima += 1;
    [cargando.value, fallo.value] = [false, null];
  }
  return { cargando, fallo, cargar, descartar };
}

/** Lo que se deriva de lo marcado: qué falta, cuánto suma y de qué días es. */
function usarLoMarcado(hallado: Hallado, marcas: Marcas, cargando: Ref<boolean>) {
  const marcado = computed<LoMarcado>(() => ({
    ...{ ventas: hallado.ventas.value, ids: marcas.ids.value, motivo: marcas.motivo.value },
    totalCentavos: hallado.factura.value.totalCentavos,
    deOtraCaja: (hallado.resumen.value?.deOtraCaja ?? 0) > 0,
  }));
  const falta = computed(() => (cargando.value ? 'Cargando las ventas.' : faltaDeLoMarcado(marcado.value)));
  const suma = computed(() => sumaDe(marcado.value.ventas, marcado.value.ids));
  const dias = computed(() => diasDe(marcado.value.ventas, marcado.value.ids));
  /** El «Sí» de la pregunta es solo para lo que cuadra; lo demás se revisa eligiendo. */
  const cuadra = computed(() => !falta.value && suma.value === hallado.factura.value.totalCentavos);
  return { marcado, falta, suma, dias, cuadra };
}

/** El día que se pregunta: abrirlo, cambiarlo y volver a él. */
function usarElDia(hallado: Hallado, marcas: Marcas, carga: ReturnType<typeof usarCargaDelDia>) {
  const dia = ref('');

  function abrir(factura: FacturaQuePregunta, halladas: VentasPorLigar): Promise<void> {
    hallado.factura.value = factura;
    hallado.halladas.value = halladas.ventas;
    hallado.resumen.value = halladas.delDia;
    hallado.ventas.value = [];
    marcas.motivo.value = '';
    marcas.elegir('');
    dia.value = halladas.delDia!.dia;
    return carga.cargar(dia.value);
  }
  function cambiarDia(nuevo: string): void {
    if (!nuevo || nuevo > hallado.factura.value.fecha) return;
    dia.value = nuevo;
    void carga.cargar(nuevo);
  }
  /** De «Elegir las ventas» a la pregunta, que habla de las de un día: se deshace lo cambiado allí. */
  function volver(): void {
    carga.descartar();
    hallado.ventas.value = hallado.ventas.value.filter((venta) => venta.dia === dia.value);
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
