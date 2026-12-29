import { computed, ref, type Ref } from 'vue';
import { conceptosPorUnidad } from '../dias-en-descanso/conceptos-por-unidad';
import { pagaDiasTrabajados } from '../planillas/detalles-de-planilla';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { Concepto } from '../../servicios/conceptos.api';
import { apiNovedades } from '../../servicios/novedades.api';
import type { Planilla } from '../../servicios/planillas.api';
import type { Trabajador } from '../../servicios/trabajadores.api';
import { hoyEnIso } from '../labores/formatos';
import * as edicionDe from './edicion-de-trabajo-en-descanso';

interface Listas {
  conceptos: Ref<Concepto[]>;
  personas: Ref<Trabajador[]>;
}

export interface Rechazo {
  trabajadorId: string;
  nombre: string;
  mensaje: string;
}

/** Una solicitud por persona: así, si el servidor rechaza a una, se dice a quién y las demás quedan anotadas. */
async function anotarUnaPorUna(
  planillaId: string,
  { edicion, conceptoId }: { edicion: edicionDe.EdicionEnDescanso; conceptoId: string },
  nombreDe: (trabajadorId: string) => string,
): Promise<Rechazo[]> {
  const rechazos: Rechazo[] = [];
  for (const trabajadorId of edicion.personas) {
    const novedad = edicionDe.novedadEnDescanso(edicion, { trabajadorId, conceptoId });
    try {
      await apiNovedades.registrarEnLaPlanilla(planillaId, [novedad]);
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
      rechazos.push({ trabajadorId, nombre: nombreDe(trabajadorId), mensaje });
    }
  }
  return rechazos;
}

/** Quiénes se pueden anotar y con qué concepto. */
function usarOpciones(planilla: Ref<Planilla | null>, listas: Listas) {
  return {
    concepto: computed(() => edicionDe.conceptoEnDescanso(listas.conceptos.value)),
    personas: computed(() =>
      listas.personas.value
        .filter((p) => p.activo && p.grupoDePagoId === planilla.value?.grupoDePagoId)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    ),
    porUnidad: computed(() => conceptosPorUnidad(listas.conceptos.value)),
  };
}

interface Estado {
  edicion: Ref<edicionDe.EdicionEnDescanso>;
  errores: Ref<Record<string, string>>;
  rechazos: Ref<Rechazo[]>;
  enviando: Ref<boolean>;
}

interface Destino {
  planilla: Ref<Planilla | null>;
  opciones: ReturnType<typeof usarOpciones>;
  recargar: () => Promise<void>;
}

/** Guarda a cada persona; las rechazadas quedan marcadas para corregir y reintentar. */
function usarEnvio(estado: Estado, { planilla, opciones, recargar }: Destino) {
  const avisos = usarAvisos();
  const nombreDe = (id: string) => opciones.personas.value.find((p) => p.id === id)?.nombre ?? 'Persona';

  async function mandar(): Promise<void> {
    const edicion = estado.edicion.value;
    const pedido = { edicion, conceptoId: opciones.concepto.value!.id };
    estado.enviando.value = true;
    estado.rechazos.value = await anotarUnaPorUna(planilla.value!.id, pedido, nombreDe);
    estado.enviando.value = false;
    const anotadas = edicion.personas.length - estado.rechazos.value.length;
    edicion.personas = estado.rechazos.value.map((r) => r.trabajadorId);
    if (!edicion.personas.length) edicion.abierta = false;
    if (!anotadas) return;
    avisos.exito(`Se anotó el trabajo de ${anotadas} ${anotadas === 1 ? 'persona' : 'personas'}.`);
    await recargar();
  }

  async function guardar(): Promise<void> {
    estado.errores.value = edicionDe.problemasEnDescanso(estado.edicion.value, planilla.value!, hoyEnIso());
    if (Object.keys(estado.errores.value).length || estado.enviando.value) return;
    await mandar();
  }

  return { guardar };
}

/** «Trabajo en descanso o asueto» escrito a mano en una planilla en borrador; lo de El día se paga desde sus pendientes. */
export function usarTrabajoEnDescanso(planilla: Ref<Planilla | null>, listas: Listas, recargar: () => Promise<void>) {
  const sesion = usarSesion();
  const opciones = usarOpciones(planilla, listas);
  const estado: Estado = {
    edicion: ref(edicionDe.enDescansoCerrado()),
    errores: ref({}),
    rechazos: ref([]),
    enviando: ref(false),
  };
  const puede = computed(
    () =>
      sesion.puede('planilla.planillas.calcular') &&
      pagaDiasTrabajados(planilla.value?.tipo ?? 'ordinaria') &&
      opciones.concepto.value !== null,
  );
  const abrir = (): void => {
    estado.errores.value = {};
    estado.rechazos.value = [];
    const porUnidad = opciones.porUnidad.value;
    const conceptoId = porUnidad.length === 1 ? porUnidad[0]!.valor : '';
    estado.edicion.value = { ...edicionDe.enDescansoCerrado(), abierta: true, conceptoId };
  };
  const cerrar = () => void (estado.edicion.value.abierta = false);
  return { ...estado, ...opciones, ...usarEnvio(estado, { planilla, opciones, recargar }), puede, abrir, cerrar };
}
