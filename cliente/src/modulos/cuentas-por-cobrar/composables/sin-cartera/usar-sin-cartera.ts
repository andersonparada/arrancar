import { computed, reactive, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiSinCartera } from '../../servicios/sin-cartera.api';
import type { PendienteSinCartera } from '../../servicios/tipos-de-sin-cartera';
import {
  alternarPendiente,
  claveDePendiente,
  filtrarPendientes,
  marcarVisibles,
  mensajeDeIngresados,
  ordenarPendientes,
  resumenDeIngreso,
  seleccionDe,
  totalesDePendientes,
  type FiltrosDeSinCartera,
} from './edicion-de-sin-cartera';

/** Lo marcado, entre lo que sigue en la bandeja. */
function usarMarcas(pendientes: Ref<PendienteSinCartera[]>) {
  const claves = ref<string[]>([]);
  const marcados = computed(() => pendientes.value.filter((p) => claves.value.includes(claveDePendiente(p))));
  return {
    claves,
    marcados,
    totales: computed(() => totalesDePendientes(marcados.value)),
    estaMarcado: (pendiente: PendienteSinCartera) => claves.value.includes(claveDePendiente(pendiente)),
    alternar: (pendiente: PendienteSinCartera) =>
      (claves.value = alternarPendiente(claves.value, claveDePendiente(pendiente))),
    marcarTodos: (visibles: PendienteSinCartera[]) => (claves.value = marcarVisibles(claves.value, visibles)),
    limpiar: () => (claves.value = []),
  };
}

/** Confirma con el resumen e ingresa lo marcado (todo o nada); con éxito o sin él, vuelve a leer la bandeja. */
function usarIngreso(marcas: ReturnType<typeof usarMarcas>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviando, enviar } = usarFormulario();

  async function ingresar(): Promise<void> {
    const elegidos = marcas.marcados.value;
    if (elegidos.length === 0 || enviando.value) return;
    const confirmado = await avisos.confirmar({
      titulo: 'Ingresar a la cartera',
      mensaje: resumenDeIngreso(elegidos),
      textoConfirmar: 'Ingresar',
    });
    if (!confirmado) return;
    const enviado = await enviar(() => apiSinCartera.ingresar(seleccionDe(elegidos)));
    if (enviado) {
      marcas.limpiar();
      const enlace = sesion.puede('cuentas-por-cobrar.documentos.ver')
        ? { texto: 'Ver Por cobrar', ruta: { name: 'cuentas-por-cobrar.documentos' } }
        : undefined;
      avisos.exito(mensajeDeIngresados(elegidos.length), enlace);
    }
    await recargar();
  }

  return { ingresar, enviando };
}

/** La bandeja «Por cobrar sin cartera»: la lista, los filtros, las marcas y el ingreso. */
export function usarSinCartera() {
  const carga = usarCarga<PendienteSinCartera[]>(
    () => apiSinCartera.listar(),
    [],
    'No se pudo traer lo que está sin cartera.',
  );
  const filtros = reactive<FiltrosDeSinCartera>({ texto: '', clase: '' });
  const visibles = computed(() => filtrarPendientes(ordenarPendientes(carga.datos.value), filtros));
  const marcas = usarMarcas(carga.datos);
  return { ...carga, filtros, visibles, marcas, ...usarIngreso(marcas, carga.cargar) };
}
