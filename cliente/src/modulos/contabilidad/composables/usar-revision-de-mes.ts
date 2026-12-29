import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPeriodos, type ClaveDePeriodo, type RevisionDelCierre } from '../servicios/periodos.api';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { debeRevisarseDeNuevo, motivoCompleto, motivoPropuesto, nombreDelPeriodo } from './logica-de-cierre';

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

/** Cierra la ventana y recarga la lista: lo que se veía ya no corresponde al servidor. */
async function soltarYRecargar(c: ContextoDeCierre): Promise<void> {
  c.periodo.value = null;
  await c.alCerrar();
}

/**
 * Manda la huella (y el motivo, si se escribió). Si lo revisado cambió o falta el motivo, vuelve a revisar; con otro
 * rechazo (el mes ya se cerró, el anterior se reabrió…) cierra la ventana y recarga la lista.
 */
async function cerrarConHuella(c: ContextoDeCierre, actual: RevisionDelCierre): Promise<void> {
  const texto = c.motivo.value.trim();
  const cuerpo = { huella: actual.huella, ...(texto ? { motivo: texto } : {}) };
  const salida: { partidas?: number } = {};
  let codigo: string | undefined;
  const salio = await c.enviar(() =>
    apiPeriodos.cerrar(actual, cuerpo).then(
      ({ partidasNumeradas }) => void (salida.partidas = partidasNumeradas),
      (error: unknown) => {
        codigo = error instanceof ErrorApi ? error.codigo : undefined;
        throw error;
      },
    ),
  );
  if (!salio) return debeRevisarseDeNuevo(codigo) ? c.revisar(actual) : soltarYRecargar(c);
  c.periodo.value = null;
  usarAvisos().exito(
    `${nombreDelPeriodo(actual)} quedó cerrado y ${salida.partidas ?? 0} partidas recibieron su número de Diario.`,
  );
  await c.alCerrar();
}

const listaParaCerrar = (revision: RevisionDelCierre | null, motivo: string): boolean =>
  !!revision && revision.faltantes.length === 0 && motivoCompleto(revision.exigeMotivo, motivo);

/** El período en revisión, lo revisado, el motivo escrito y si ya se puede cerrar. */
function usarEstadoDeLaRevision() {
  const periodo = ref<ClaveDePeriodo | null>(null);
  const motivo = ref('');
  const { revision, revisando, revisar } = usarPedidoDeRevision(periodo);
  // Lo que la revisión explica llega como motivo escrito, para que quien cierra lo acepte o lo cambie.
  watch(revision, (actual) => {
    if (actual && !motivo.value) motivo.value = motivoPropuesto(actual.hallazgos);
  });
  const titulo = computed(() => (periodo.value ? `Cerrar ${nombreDelPeriodo(periodo.value)}` : ''));
  const puedeCerrar = computed(() => !revisando.value && listaParaCerrar(revision.value, motivo.value));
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
