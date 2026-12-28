import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiLotes, type FichaDeLote } from '../../servicios/lotes.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { textoDeCabezas } from '../cabezas/lotes-por-cabezas';
import { enOtroLote, type AnimalElegible } from '../traslados/seleccion-de-animales';

export type AccionDeLote = 'cerrar' | 'sacar' | 'agregar';

interface TextosDeLaAccion {
  titulo: string;
  boton: string;
  fecha: string;
  listo: string;
}

const TEXTOS: Record<AccionDeLote, TextosDeLaAccion> = {
  cerrar: { titulo: 'Cerrar el lote', boton: 'Cerrar lote', fecha: 'Fecha de cierre', listo: 'Lote cerrado.' },
  sacar: {
    titulo: 'Sacar del lote',
    boton: 'Sacar del lote',
    fecha: 'Salen desde',
    listo: 'Animales sacados del lote.',
  },
  agregar: {
    titulo: 'Agregar animales al lote',
    boton: 'Agregar al lote',
    fecha: 'Entran desde',
    listo: 'Animales agregados al lote.',
  },
};

/** Los animales que la acción toca: los que salen (por id) o los que entran (con su lote actual). */
export interface AnimalesDeLaAccion {
  salen: readonly string[];
  entran: readonly AnimalElegible[];
}

const cabezas = (cantidad: number) => `${cantidad} ${cantidad === 1 ? 'animal' : 'animales'}`;

/** Lo que dice la ventana antes de guardar: qué va a pasar, para que nadie lo haga a ciegas. */
export function resumenDeLaAccion(
  accion: AccionDeLote,
  lote: Pick<FichaDeLote, 'id' | 'nombre' | 'cabezas'> & Partial<Pick<FichaDeLote, 'manejo'>>,
  animales: AnimalesDeLaAccion,
): string {
  if (accion === 'cerrar')
    return lote.cabezas > 0
      ? `El lote «${lote.nombre}» todavía tiene ${
          lote.manejo === 'por_cabezas'
            ? `${textoDeCabezas(lote.cabezas)}: para cerrarlo primero hay que sacarlas.`
            : `${cabezas(lote.cabezas)}: para cerrarlo primero hay que sacarlos o moverlos.`
        }`
      : `El lote «${lote.nombre}» queda cerrado y ya no recibe animales; podrá reabrirlo si hace falta.`;
  if (accion === 'sacar') {
    const [salen, quedan] = animales.salen.length === 1 ? ['Saldrá', 'queda'] : ['Saldrán', 'quedan'];
    return `${salen} ${cabezas(animales.salen.length)} de «${lote.nombre}»; ${quedan} en su finca, sin lote.`;
  }
  const deOtro = enOtroLote(animales.entran, lote.id);
  const base = `Entrarán ${cabezas(animales.entran.length)} a «${lote.nombre}».`;
  return deOtro ? `${base} ${deOtro} salen de su lote actual.` : base;
}

/** Qué ventana está abierta y lo que el operador va eligiendo en ella. */
function usarEstadoDeLaVentana() {
  const accion = ref<AccionDeLote | null>(null);
  const fecha = ref(hoyEnIso());
  const paraSacar = ref<string[]>([]);
  const paraAgregar = ref<AnimalElegible[]>([]);
  const sinNada = computed(
    () =>
      (accion.value === 'sacar' && !paraSacar.value.length) ||
      (accion.value === 'agregar' && !paraAgregar.value.length),
  );
  return { accion, fecha, paraSacar, paraAgregar, sinNada };
}

type Estado = ReturnType<typeof usarEstadoDeLaVentana>;

function llamada(lote: FichaDeLote, cual: AccionDeLote, estado: Estado) {
  const { fecha, paraSacar, paraAgregar } = estado;
  if (cual === 'cerrar') return apiLotes.cerrar(lote.id, fecha.value);
  if (cual === 'sacar') return apiLotes.sacarAnimales(lote.id, paraSacar.value, fecha.value);
  return apiLotes.agregarAnimales(
    lote.id,
    paraAgregar.value.map((animal) => animal.id),
    fecha.value,
  );
}

/** Guardar lo de la ventana abierta: avisa, limpia lo elegido, cierra la ventana y recarga la ficha. */
function usarConfirmacion(estado: Estado, ficha: Ref<FichaDeLote | null>, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();

  async function confirmar(): Promise<void> {
    const lote = ficha.value;
    const cual = estado.accion.value;
    if (!lote || !cual || !(await enviar(() => llamada(lote, cual, estado)))) return;
    usarAvisos().exito(TEXTOS[cual].listo);
    estado.paraSacar.value = [];
    estado.paraAgregar.value = [];
    estado.accion.value = null;
    await recargar();
  }

  return { enviando, errores, confirmar };
}

/** Las ventanas de la ficha del lote: cerrar, sacar y agregar animales, con su fecha y su recarga. */
export function usarAccionesDelLote(ficha: Ref<FichaDeLote | null>, recargar: () => Promise<void>) {
  const estado = usarEstadoDeLaVentana();
  const { accion, fecha, paraSacar, paraAgregar } = estado;
  const confirmacion = usarConfirmacion(estado, ficha, recargar);

  const abrir = (cual: AccionDeLote): void => {
    accion.value = cual;
    fecha.value = hoyEnIso();
    confirmacion.errores.value = {};
  };
  const resumen = computed(() =>
    ficha.value && accion.value
      ? resumenDeLaAccion(accion.value, ficha.value, { salen: paraSacar.value, entran: paraAgregar.value })
      : '',
  );

  return {
    ...estado,
    ...confirmacion,
    resumen,
    textos: computed(() => (accion.value ? TEXTOS[accion.value] : null)),
    abrir,
    cerrarVentana: () => (accion.value = null),
  };
}
