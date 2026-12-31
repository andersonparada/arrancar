import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRecepciones, type PorRecibir } from '../../servicios/recepciones.api';
import { fechaDeHoy } from '../ordenes/fechas';
import {
  conTodoLoPendiente,
  datosDeRecepcion,
  deMas,
  faltantesDeRecepcion,
  recepcionNueva,
  type FormularioDeRecepcion,
} from './edicion-de-recepcion';

const NADA: PorRecibir = { revision: 0, proveedorNombre: '', lineas: [], bodegas: [] };

function confirmarRecibo(sobran: string[]): Promise<boolean> {
  const mensaje = sobran.length
    ? `Llegó más de lo pedido de: ${sobran.join(', ')}. ¿Anotarlo así?`
    : 'Se anotará lo que llegó. Si después hay un error, se anula el recibo y se vuelve a anotar.';
  return usarAvisos().confirmar({ titulo: 'Anotar lo que llegó', mensaje, textoConfirmar: 'Anotar' });
}

function usarPorRecibir(ordenId: string) {
  const edicion = ref<FormularioDeRecepcion>(recepcionNueva(fechaDeHoy(), NADA));
  const carga = usarCarga<PorRecibir>(
    async () => {
      const porRecibir = await apiRecepciones.porRecibir(ordenId);
      edicion.value = recepcionNueva(fechaDeHoy(), porRecibir);
      return porRecibir;
    },
    NADA,
    'No se pudo abrir lo que falta por llegar.',
  );
  return { edicion, porRecibir: carga.datos, cargando: carga.cargando, fallo: carga.fallo };
}

export function usarRecibir(ordenId: string) {
  const base = usarPorRecibir(ordenId);
  const { edicion, porRecibir } = base;
  const router = useRouter();
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  // La misma para los reintentos: con mala señal no se anota dos veces.
  const claveDeIdempotencia = crypto.randomUUID();
  const hayBodega = computed(() => porRecibir.value.lineas.some((linea) => linea.entraABodega));
  const llegoTodo = () => (edicion.value = conTodoLoPendiente(edicion.value, porRecibir.value.lineas));

  async function guardar(): Promise<void> {
    errores.value = faltantesDeRecepcion(edicion.value, porRecibir.value.lineas);
    if (Object.keys(errores.value).length) return;
    if (!(await confirmarRecibo(deMas(edicion.value, porRecibir.value.lineas)))) return;
    const { revision } = porRecibir.value;
    const datos = datosDeRecepcion(edicion.value, { revision, claveDeIdempotencia });
    const listo = await enviar(async () => {
      const { avisos: delServidor } = await apiRecepciones.anotar(ordenId, datos);
      avisos.exito(['Anotado lo que llegó.', ...delServidor].join(' '));
    });
    if (listo) await router.replace({ name: 'compras.ordenes.ficha', params: { ordenId } });
  }

  return { ...base, hayBodega, llegoTodo, guardar, enviando, errores };
}
