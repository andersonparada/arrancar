import { computed, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiBandeja,
  type ConsultaDeDescartadas,
  type Descartadas,
  type LineaDescartada,
} from '../../servicios/bandeja.api';
import {
  consultaDeDescartadas,
  errorDeFechas,
  opcionesDeProveedores,
  paginaALaQueVolver,
  sinFiltros,
} from './filtros-de-descartadas';
import { nombreDeLinea } from './textos-de-bandeja';

const VACIAS: Descartadas = { lineas: [], total: 0, pagina: 1, porPagina: 50, proveedores: [] };

/** Pide la página; las respuestas que llegan tarde, tras otra petición, se ignoran. */
function usarPeticionMasReciente() {
  const avisos = usarAvisos();
  const cargando = ref(false);
  const fallo = ref(false);
  let ultima = 0;

  async function pedir(consulta: ConsultaDeDescartadas, recibir: (llegada: Descartadas) => void): Promise<void> {
    const esta = ++ultima;
    cargando.value = true;
    fallo.value = false;
    try {
      const llegada = await apiBandeja.listarDescartadas(consulta);
      if (esta === ultima) recibir(llegada);
    } catch (error) {
      if (esta !== ultima) return;
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar lo descartado.');
    } finally {
      if (esta === ultima) cargando.value = false;
    }
  }

  return { cargando, fallo, pedir };
}

/** La página de lo descartado según los filtros; si quedó vacía, se pasa a la última que exista. */
function usarPaginaDeDescartadas() {
  const respuesta = ref<Descartadas>(VACIAS);
  const filtros = ref(sinFiltros());
  const pagina = ref(1);
  const { cargando, fallo, pedir } = usarPeticionMasReciente();

  function recibir(llegada: Descartadas): void {
    const volver = paginaALaQueVolver(llegada);
    if (volver) pagina.value = volver;
    else respuesta.value = llegada;
  }

  async function cargar(): Promise<void> {
    if (errorDeFechas(filtros.value)) return;
    await pedir(consultaDeDescartadas(filtros.value, pagina.value), recibir);
  }

  return { respuesta, filtros, pagina, cargando, fallo, cargar };
}

/** Devolver una línea a la bandeja: repite los avisos del servidor y vuelve a traer las listas. */
function usarDevolucion(alDevolver: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const devolviendo = ref<string | null>(null);

  async function devolver(linea: LineaDescartada): Promise<void> {
    if (enviando.value) return;
    devolviendo.value = linea.lineaId;
    let delServidor: string[] = [];
    const aceptado = await enviar(async () => {
      delServidor = (await apiBandeja.devolver(linea.lineaId)).avisos;
    });
    devolviendo.value = null;
    if (!aceptado) return;
    avisos.exito(`La ${nombreDeLinea(linea)} volvió a la bandeja.`);
    delServidor.forEach((aviso) => avisos.info(aviso));
    await alDevolver();
  }

  return { devolviendo, devolver };
}

/** Vuelve a la primera página al cambiar un filtro; trae la lista al abrir la pestaña y al cambiar de página. */
function cargarCuandoCambie(lista: ReturnType<typeof usarPaginaDeDescartadas>, activa: Ref<boolean>): void {
  watch(activa, (abierta) => abierta && void lista.cargar(), { immediate: true });
  watch(lista.pagina, () => void lista.cargar());
  watch(
    lista.filtros,
    () => {
      if (lista.pagina.value === 1) void lista.cargar();
      else lista.pagina.value = 1;
    },
    { deep: true },
  );
}

/** La pestaña «Descartadas»: lo apartado de la bandeja, con filtros, páginas y «Devolver a la bandeja». */
export function usarDescartadas(activa: Ref<boolean>, alDevolver: () => Promise<void>) {
  const lista = usarPaginaDeDescartadas();
  cargarCuandoCambie(lista, activa);
  const devolucion = usarDevolucion(async () => {
    await alDevolver();
    await lista.cargar();
  });
  return reactive({
    ...lista,
    ...devolucion,
    proveedores: computed(() => opcionesDeProveedores(lista.respuesta.value.proveedores)),
    errorDeFechas: computed(() => errorDeFechas(lista.filtros.value)),
    quitarFiltros: () => void (lista.filtros.value = sinFiltros()),
  });
}
