import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDibujos, type Dibujo, type DibujosDeParcela } from '../../servicios/dibujos.api';
import { apiMediciones } from '../../servicios/mediciones.api';
import type { FichaDeParcela } from '../../servicios/parcelas.api';
import { hoyEnIso, medicionQueRige } from '../mediciones/edicion-de-medicion';
import { registrarConfirmando } from '../mediciones/registrar-con-confirmacion';
import { usarAjustesDeSuperficie } from '../superficie/usar-ajustes-de-superficie';
import { edicionDeAreaNueva, planDeArea, type EdicionDeArea } from './uso-del-area';

type Ficha = () => FichaDeParcela | null;

/** La ventana: qué dibujo, qué se escribe y lo que quedaría. */
function usarEdicionDeArea(ficha: Ficha) {
  const { ajustes } = usarAjustesDeSuperficie();
  const dibujoElegido = ref<Dibujo | null>(null);
  const edicion = ref<EdicionDeArea | null>(null);
  const rige = computed(() => medicionQueRige(ficha()?.mediciones ?? [], edicion.value?.vigenteDesde ?? hoyEnIso()));
  const plan = computed(() => {
    if (!edicion.value || !dibujoElegido.value) return null;
    return planDeArea(edicion.value, { dibujo: dibujoElegido.value, rige: rige.value, ajustes: ajustes.value });
  });

  function abrir(dibujo: Dibujo): void {
    dibujoElegido.value = dibujo;
    edicion.value = edicionDeAreaNueva(dibujo, hoyEnIso());
  }

  return { edicion, dibujoElegido, rige, plan, ajustes, abrir, cerrar: () => (edicion.value = null) };
}

/** «Usar esta área para trabajar»: se envía como una medición más. */
function usarAreaDeDibujo(parcelaId: string, ficha: Ficha, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const ventana = usarEdicionDeArea(ficha);

  async function guardar(): Promise<void> {
    const datos = ventana.plan.value?.datos;
    if (!datos) return;
    let registrada = false;
    const bien = await enviar(async () => {
      registrada = await registrarConfirmando(datos, {
        registrar: (pedido) => apiMediciones.registrar(parcelaId, pedido),
        confirmar: avisos.confirmar,
      });
    });
    if (!bien || !registrada) return;
    avisos.exito('Superficie registrada como una medición nueva.');
    ventana.cerrar();
    await recargar();
  }

  return { ...ventana, enviando, guardar };
}

/** Mostrar en el plano y anular, con su motivo. */
function usarCambiosDeDibujo(alCambiar: (dibujos: DibujosDeParcela) => void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const anulacion = ref<{ dibujo: Dibujo; motivo: string } | null>(null);

  async function mostrarEnElPlano(dibujo: Dibujo): Promise<void> {
    if (await enviar(async () => alCambiar(await apiDibujos.mostrarEnElPlano(dibujo.id)))) {
      avisos.exito('El plano de la finca muestra ahora este dibujo.');
    }
  }

  async function anular(): Promise<void> {
    const pedida = anulacion.value;
    if (!pedida) return;
    if (!(await enviar(async () => alCambiar(await apiDibujos.anular(pedida.dibujo.id, pedida.motivo))))) return;
    avisos.exito('Dibujo anulado.');
    anulacion.value = null;
  }

  const pedirAnulacion = (dibujo: Dibujo) => (anulacion.value = { dibujo, motivo: '' });
  return { anulacion, anulando: enviando, erroresDeAnulacion: errores, mostrarEnElPlano, pedirAnulacion, anular };
}

/** La pestaña «Dibujo» de la ficha. */
export function usarDibujosDeParcela(parcelaId: string, ficha: Ficha, recargar: () => Promise<void>) {
  const router = useRouter();
  const lista = usarCarga(
    () => apiDibujos.listar(parcelaId),
    { tituloM2: null, dibujos: [] } as DibujosDeParcela,
    'No se pudieron cargar los dibujos.',
  );
  return {
    lista: lista.datos,
    cargando: lista.cargando,
    caminar: () => router.push({ name: 'parcelas.parcelas.caminar', params: { parcelaId } }),
    subirKml: () => router.push({ name: 'parcelas.parcelas.kml', params: { parcelaId } }),
    escribirCoordenadas: () => router.push({ name: 'parcelas.parcelas.coordenadas', params: { parcelaId } }),
    area: usarAreaDeDibujo(parcelaId, ficha, recargar),
    cambios: usarCambiosDeDibujo((dibujos) => (lista.datos.value = dibujos)),
  };
}

export type DibujosDeLaFicha = ReturnType<typeof usarDibujosDeParcela>;
