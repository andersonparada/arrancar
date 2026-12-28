import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiCierre, type EstadoDelCierre } from '../../servicios/cierre.api';
import { fechaDeHoy } from './cierre-sugerido';
import {
  edicionInicial,
  erroresDeCierre,
  fechaMaxima,
  type EdicionDeCierre,
  type ModoDeCierre,
} from './edicion-de-cierre';

const enviarAlServidor = ({ modo, fecha, motivo }: EdicionDeCierre) =>
  modo === 'cerrar' ? apiCierre.cerrar(fecha) : apiCierre.reabrir(fecha, motivo.trim());

/** La ventana de cerrar o reabrir: valida lo escrito, lo envía y deja la pantalla con el estado nuevo. */
function usarCambioDeCierre(estado: Ref<EstadoDelCierre>) {
  const edicion = ref<EdicionDeCierre | null>(null);
  const { enviando, errores, enviar } = usarFormulario();
  const maximo = computed(() =>
    edicion.value ? fechaMaxima(edicion.value.modo, fechaDeHoy(), estado.value.cerradoHasta) : '',
  );

  function abrir(modo: ModoDeCierre): void {
    errores.value = {};
    edicion.value = edicionInicial(modo, fechaDeHoy(), estado.value);
  }

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    if (!actual) return;
    const faltantes = erroresDeCierre(actual);
    if (Object.keys(faltantes).length) return void (errores.value = faltantes);
    // Lo que responde el cambio no trae la fecha de inicio: se conserva la consultada.
    const cambiar = async () => (estado.value = { ...estado.value, ...(await enviarAlServidor(actual)) });
    if (!(await enviar(cambiar))) return;
    const hecho = actual.modo === 'cerrar' ? 'cerrada' : 'reabierta; queda cerrada';
    usarAvisos().exito(`Ganadería quedó ${hecho} hasta el ${formatearFecha(actual.fecha)}.`);
    edicion.value = null;
  }

  const cerrarVentana = () => (edicion.value = null);
  return { edicion, maximo, enviando, errores, abrir, guardar, cerrarVentana };
}

/** La pantalla «Cierre de Ganadería»: la fecha vigente, el historial y las acciones de cerrar y reabrir. */
export function usarCierreDeGanaderia() {
  const carga = usarCarga<EstadoDelCierre>(
    () => apiCierre.consultar(),
    { cerradoHasta: null, historial: [] },
    'No se pudo consultar el cierre de Ganadería.',
  );
  return {
    estado: carga.datos,
    cargando: carga.cargando,
    fallo: carga.fallo,
    cargar: carga.cargar,
    cambio: usarCambioDeCierre(carga.datos),
  };
}
