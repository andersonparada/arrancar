import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiRecepciones,
  type ConsultaDeDescartadas,
  type Descartadas,
  type LineaDescartada,
} from '../../servicios/recepciones.api';
import { apiRestos } from '../../servicios/restos.api';
import {
  claveDeDescartada,
  consultaDeDescartadas,
  DESCARTADAS_POR_PAGINA,
  errorDeFechas,
  opcionesDeProveedores,
  paginaALaQueVolver,
  sinFiltros,
} from './filtros-de-descartadas';

const VACIAS: Descartadas = { lineas: [], total: 0, pagina: 1, limite: DESCARTADAS_POR_PAGINA, proveedores: [] };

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
      const llegada = await apiRecepciones.listarDescartadas(consulta);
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

/** Devolver una línea a la bandeja: repite los avisos del servidor y vuelve a traer las dos listas. */
function usarDevolucionALaBandeja(alDevolver: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const devolviendo = ref<string | null>(null);

  async function pedirDevolucion({ restoId, lineaId }: LineaDescartada): Promise<string[]> {
    if (!restoId) return (await apiRecepciones.devolverALaBandeja(lineaId)).avisos;
    await apiRestos.devolver(restoId);
    return [];
  }

  async function devolver(linea: LineaDescartada): Promise<void> {
    if (enviando.value) return;
    devolviendo.value = claveDeDescartada(linea);
    let delServidor: string[] = [];
    const aceptado = await enviar(async () => {
      delServidor = await pedirDevolucion(linea);
    });
    devolviendo.value = null;
    if (!aceptado) return;
    avisos.exito(`${linea.documento}, línea ${linea.numeroDeLinea}: volvió a la bandeja «Por recibir».`);
    delServidor.forEach((aviso) => avisos.info(aviso));
    await alDevolver();
  }

  return { devolviendo, devolver };
}

/** La pestaña «Descartadas»: se trae al abrirla (`activa`), al cambiar de filtro o de página y tras devolver. */
export function usarDescartadas(activa: Ref<boolean>, alDevolver: () => Promise<void>) {
  const lista = usarPaginaDeDescartadas();
  watch(activa, (abierta) => abierta && void lista.cargar());
  watch(lista.pagina, () => void lista.cargar());
  watch(
    lista.filtros,
    () => {
      if (lista.pagina.value === 1) void lista.cargar();
      else lista.pagina.value = 1;
    },
    { deep: true },
  );

  return {
    ...lista,
    proveedores: computed(() => opcionesDeProveedores(lista.respuesta.value.proveedores)),
    errorDeFechas: computed(() => errorDeFechas(lista.filtros.value)),
    quitarFiltros: () => (lista.filtros.value = sinFiltros()),
    ...usarDevolucionALaBandeja(async () => {
      await alDevolver();
      await lista.cargar();
    }),
  };
}
