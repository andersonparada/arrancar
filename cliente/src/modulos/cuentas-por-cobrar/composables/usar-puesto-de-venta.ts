import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiMostrador, type FormaDelMostrador, type TurnoAbierto } from '../servicios/mostrador.api';
import type { CatalogoDelMostrador } from './usar-catalogo-del-mostrador';
import { formaPredeterminada, formasDeLaCaja } from './reglas-del-mostrador';

const RECUERDO_DE_CAJA = 'arrancar.mostrador.caja';

function cajaRecordada(catalogo: CatalogoDelMostrador): string | null {
  const recordada = localStorage.getItem(RECUERDO_DE_CAJA);
  const cajas = catalogo.cajas;
  return cajas.find((caja) => caja.id === recordada)?.id ?? cajas[0]?.id ?? null;
}

/** El turno abierto de la caja; una caja directa no lleva turno. */
function usarTurnoAbierto(cajaId: Ref<string | null>, esDirecta: Ref<boolean>) {
  const avisos = usarAvisos();
  const turno = ref<TurnoAbierto | null>(null);
  const buscando = ref(false);

  async function buscar(): Promise<void> {
    turno.value = null;
    if (!cajaId.value || esDirecta.value) return;
    buscando.value = true;
    try {
      const { turnosAbiertos } = await apiMostrador.catalogo();
      turno.value = turnosAbiertos.find((abierto) => abierto.cajaId === cajaId.value) ?? null;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo revisar el turno de la caja.');
    } finally {
      buscando.value = false;
    }
  }

  watch([cajaId, esDirecta], () => void buscar());
  return { turno, buscando, buscar };
}

const RECUERDO_DE_FORMA = 'arrancar.mostrador.forma';

/**
 * Solo donde hay formas con factura electrónica se recuerda la última usada: conviven con las de control y el cajero no
 * debe elegirla en cada venta. Sin ellas, como siempre: la predeterminada de la caja.
 */
const conCertificador = (formas: FormaDelMostrador[]) => formas.some((forma) => forma.certificador);

function formaInicial(formas: FormaDelMostrador[], cajaId: string): string | null {
  const recordada = conCertificador(formas) ? localStorage.getItem(RECUERDO_DE_FORMA) : null;
  return (
    formas.find((forma) => forma.id === recordada && !forma.soloAlCredito)?.id ??
    formaPredeterminada(formas, cajaId)?.id ??
    null
  );
}

/**
 * La venta siguiente suele ser de contado: la forma que solo sirve al crédito (factura cambiaria) no se queda elegida.
 */
export function soltarLaFormaSoloAlCredito(
  formaId: Ref<string | null>,
  { formas, cajaId }: { formas: FormaDelMostrador[]; cajaId: string | null },
): void {
  if (!cajaId || !formas.find((forma) => forma.id === formaId.value)?.soloAlCredito) return;
  const deContado = formas.filter((forma) => !forma.soloAlCredito);
  formaId.value = formaPredeterminada(deContado, cajaId)?.id ?? formaId.value;
}

/** Solo se recuerda lo que eligió el cajero, no lo que la pantalla propone sola. */
function recordarLaElegida(formaId: Ref<string | null>, formas: Ref<FormaDelMostrador[]>) {
  let proponiendo = false;
  watch(
    formaId,
    (id) => !proponiendo && id && conCertificador(formas.value) && localStorage.setItem(RECUERDO_DE_FORMA, id),
    { flush: 'sync' },
  );
  return (id: string | null): void => {
    proponiendo = true;
    formaId.value = id;
    proponiendo = false;
  };
}

/** La forma elegida: si deja de ofrecerse (otra caja, otro usuario), pasa a la predeterminada de la caja. */
function usarFormaElegida(cajaId: Ref<string | null>, formas: Ref<FormaDelMostrador[]>) {
  const formaId = ref<string | null>(null);
  const proponer = recordarLaElegida(formaId, formas);
  watch(
    [cajaId, formas],
    () => {
      if (formas.value.some((candidata) => candidata.id === formaId.value)) return;
      proponer(cajaId.value ? formaInicial(formas.value, cajaId.value) : null);
    },
    { immediate: true },
  );
  return formaId;
}

/**
 * Dónde se vende: la caja (con la última que usó este navegador), su turno abierto y la forma de venta. Lo que se ofrece
 * sale del catálogo que el servidor entregó; la venta la revisa el servidor.
 */
export function usarPuestoDeVenta(catalogo: Ref<CatalogoDelMostrador>) {
  const sesion = usarSesion();
  const cajaId = ref<string | null>(null);
  const caja = computed(() => catalogo.value.cajas.find((candidata) => candidata.id === cajaId.value) ?? null);
  const esDirecta = computed(() => caja.value?.clase === 'directa');
  const formas = computed(() =>
    cajaId.value ? formasDeLaCaja(catalogo.value.formas, cajaId.value, sesion.usuario?.id ?? '') : [],
  );
  const formaId = usarFormaElegida(cajaId, formas);
  const forma = computed(() => formas.value.find((candidata) => candidata.id === formaId.value) ?? null);
  const { turno, buscando, buscar } = usarTurnoAbierto(cajaId, esDirecta);

  watch(catalogo, (nuevo) => {
    if (!nuevo.cajas.some((candidata) => candidata.id === cajaId.value)) cajaId.value = cajaRecordada(nuevo);
  });
  watch(cajaId, (id) => id && localStorage.setItem(RECUERDO_DE_CAJA, id));

  /** Se puede vender: hay caja y forma, y la caja con turno tiene su turno abierto. */
  const puedeVender = computed(() => !!caja.value && !!forma.value && (esDirecta.value || !!turno.value));
  return { cajaId, formaId, caja, forma, formas, esDirecta, turno, buscando, buscarTurno: buscar, puedeVender };
}
