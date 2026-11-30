import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPeriodos, type ClaveDePeriodo, type RevisionDelCierre } from '../servicios/periodos.api';
import { motivoCompleto, nombreDelPeriodo } from './logica-de-cierre';

/** Pide la revisión de un mes; si falla, avisa y cierra la ventana (`periodo` vuelve a `null`). */
function usarPedidoDeRevision(periodo: Ref<ClaveDePeriodo | null>) {
  const avisos = usarAvisos();
  const revision = ref<RevisionDelCierre | null>(null);
  const revisando = ref(false);

  async function revisar(clave: ClaveDePeriodo): Promise<void> {
    revisando.value = true;
    try {
      revision.value = await apiPeriodos.revisar(clave);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo revisar el mes.');
      periodo.value = null;
    } finally {
      revisando.value = false;
    }
  }

  return { revision, revisando, revisar };
}

interface ContextoDeCierre {
  periodo: Ref<ClaveDePeriodo | null>;
  motivo: Ref<string>;
  revisar: (clave: ClaveDePeriodo) => Promise<void>;
  enviar: (accion: () => Promise<unknown>) => Promise<boolean>;
  alCerrar: () => Promise<void>;
}

/** Manda la huella (y el motivo, si se escribió); si el servidor no cierra, vuelve a revisar para mostrar lo vigente. */
async function cerrarConHuella(c: ContextoDeCierre, actual: RevisionDelCierre): Promise<void> {
  const texto = c.motivo.value.trim();
  const cuerpo = { huella: actual.huella, ...(texto ? { motivo: texto } : {}) };
  const salida: { partidas?: number } = {};
  const salio = await c.enviar(async () => {
    salida.partidas = (await apiPeriodos.cerrar(actual, cuerpo)).partidasNumeradas;
  });
  if (!salio) return c.revisar(actual);
  c.periodo.value = null;
  usarAvisos().exito(
    `${nombreDelPeriodo(actual)} quedó cerrado y ${salida.partidas ?? 0} partidas recibieron su número de Diario.`,
  );
  await c.alCerrar();
}

/** El período en revisión, lo revisado, el motivo escrito y si ya se puede cerrar. */
function usarEstadoDeLaRevision() {
  const periodo = ref<ClaveDePeriodo | null>(null);
  const motivo = ref('');
  const { revision, revisando, revisar } = usarPedidoDeRevision(periodo);
  const titulo = computed(() => (periodo.value ? `Cerrar ${nombreDelPeriodo(periodo.value)}` : ''));
  const puedeCerrar = computed(
    () => !!revision.value && !revisando.value && motivoCompleto(revision.value.exigeMotivo, motivo.value),
  );
  return { periodo, motivo, revision, revisando, revisar, titulo, puedeCerrar };
}

/**
 * Revisar un mes antes de cerrarlo: el servidor reprocesa los hechos pendientes y arma la lista de control con su
 * huella. Cerrar manda esa huella; si algo cambió o falló, se vuelve a revisar para mostrar lo vigente.
 */
export function usarRevisionDeMes(alCerrar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const estado = usarEstadoDeLaRevision();
  const { periodo, motivo, revision, revisar, puedeCerrar } = estado;

  async function abrir(clave: ClaveDePeriodo): Promise<void> {
    revision.value = null;
    motivo.value = '';
    errores.value = {};
    periodo.value = clave;
    await revisar(clave);
  }

  const cerrar = async (): Promise<void> => {
    if (revision.value && puedeCerrar.value) {
      await cerrarConHuella({ periodo, motivo, revisar, enviar, alCerrar }, revision.value);
    }
  };

  return { ...estado, enviando, errores, abrir, cerrar, descartar: () => (periodo.value = null) };
}
