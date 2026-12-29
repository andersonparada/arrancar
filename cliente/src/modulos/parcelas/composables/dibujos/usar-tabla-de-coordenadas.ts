import { computed, ref, watch } from 'vue';
import { usarAvisoAlSalir } from '@/modulos/core/composables/usar-aviso-al-salir';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDibujos, type LecturaDeSistema } from '../../servicios/dibujos.api';
import { dibujoDeTabla, type DatosDelLevantado } from './figura-leida';
import { consejoDe, problemaDe, type Consejo, type SistemaEscrito } from './sistemas';
import { entenderTabla } from './tabla-de-coordenadas';
import { usarGuardadoDeFigura } from './usar-guardado-de-figura';

/** Lo escrito y cómo se entendió; al cambiarlo, lo ya convertido deja de valer. */
function usarTablaEscrita(parcelaId: string) {
  const { enviando, enviar } = usarFormulario();
  const texto = ref('');
  const sistema = ref<SistemaEscrito | null>(null);
  const volteadas = ref(false);
  const lecturas = ref<LecturaDeSistema[] | null>(null);
  const entendida = computed(() => entenderTabla(texto.value, volteadas.value));
  watch([texto, volteadas], () => (lecturas.value = null));

  async function convertir(): Promise<void> {
    const { filas, problemas } = entendida.value;
    if (problemas.length > 0 || filas.length === 0) return;
    const puntos = filas.map(({ x, y }) => ({ x, y }));
    await enviar(async () => (lecturas.value = (await apiDibujos.convertirTabla(parcelaId, puntos)).lecturas));
  }

  return { texto, sistema, volteadas, lecturas, entendida, convirtiendo: enviando, convertir };
}

/** La pantalla «Dibujo desde coordenadas». */
export function usarTablaDeCoordenadas(parcelaId: string) {
  const tabla = usarTablaEscrita(parcelaId);
  const guardado = usarGuardadoDeFigura(parcelaId);
  const { sistema, lecturas, volteadas, texto } = tabla;
  const elegida = computed(() => lecturas.value?.find((l) => l.sistema === sistema.value) ?? null);
  const figura = computed(() => (elegida.value?.figura.geometria ? elegida.value.figura : null));
  const consejo = computed(() => (lecturas.value && sistema.value ? consejoDe(lecturas.value, sistema.value) : null));
  const problema = computed(() => (elegida.value ? problemaDe(elegida.value) : null));
  // Cada figura distinta es un envío distinto; reintentar la misma usa la misma clave.
  const clave = computed(() => (figura.value ? crypto.randomUUID() : ''));
  usarAvisoAlSalir(() => texto.value.trim() !== '');

  async function seguirConsejo(accion: NonNullable<Consejo['accion']>): Promise<void> {
    if (accion.tipo === 'sistema') return void (sistema.value = accion.sistema);
    volteadas.value = !volteadas.value;
    await tabla.convertir();
  }

  async function guardar(datos: DatosDelLevantado): Promise<void> {
    const geometria = figura.value?.geometria;
    if (!geometria || !elegida.value) return;
    const comunes = { claveDeIdempotencia: clave.value, geometria, ...datos };
    await guardado.guardar(dibujoDeTabla(comunes, elegida.value.sistema), () => (texto.value = ''));
  }

  return { ...tabla, ...guardado, figura, problema, consejo, clave, seguirConsejo, guardar };
}
