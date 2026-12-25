import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { enviarConAvisos } from './avisos-de-lo-guardado';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';
import { apiPlanillas, type Planilla } from '../../servicios/planillas.api';
import { apiTrabajadores, type Trabajador } from '../../servicios/trabajadores.api';
import {
  aplicarPincel,
  celdasYaRegistradas,
  diasDelPeriodo,
  novedadesDeLaGrilla,
  novedadesDeMas,
  type Celdas,
  type Pincel,
} from './edicion-de-novedades';
import { avisoDeSueldo, cobraPorDia, pincelAplica } from './cobro-por-dia';
import { jornadasPorPersona } from './edicion-de-asistencia';
import { extrasYaRegistrados } from './extras-registrados';
import { problemasDeLaCaptura, SIN_EXTRAS, type ConceptosDeCaptura, type ExtrasDelDia } from './novedades-de-captura';
import { usarConceptosDeCaptura } from './usar-conceptos-de-captura';

interface DatosDeLaGrilla {
  planilla: Planilla;
  novedades: Novedad[];
  trabajadores: Trabajador[];
}

async function traerLaGrilla(planillaId: string): Promise<DatosDeLaGrilla | null> {
  const [planilla, novedades, trabajadores] = await Promise.all([
    apiPlanillas.obtener(planillaId),
    apiNovedades.deLaPlanilla(planillaId),
    apiTrabajadores.listar(),
  ]);
  return { planilla, novedades, trabajadores };
}

/** Las personas activas del grupo de la planilla, por nombre. */
const personasDelGrupo = (datos: DatosDeLaGrilla): Trabajador[] =>
  datos.trabajadores
    .filter((t) => t.activo && t.grupoDePagoId === datos.planilla.grupoDePagoId)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/** La planilla, sus personas, los días del período y lo que ya está registrado. */
function usarDatosDeLaGrilla(planillaId: string) {
  const carga = usarCarga<DatosDeLaGrilla | null>(
    () => traerLaGrilla(planillaId),
    null,
    'No se pudo cargar la grilla.',
  );
  const planilla = computed(() => carga.datos.value?.planilla ?? null);
  return {
    planilla,
    cargando: carga.cargando,
    recargar: carga.cargar,
    personas: computed(() => (carga.datos.value ? personasDelGrupo(carga.datos.value) : [])),
    dias: computed(() => (planilla.value ? diasDelPeriodo(planilla.value.desde, planilla.value.hasta) : [])),
    yaRegistradas: computed(() => celdasYaRegistradas(carga.datos.value?.novedades ?? [])),
    extrasRegistrados: computed(() => extrasYaRegistrados(carga.datos.value?.novedades ?? [])),
    deCuadrilla: computed(() => Object.fromEntries(jornadasPorPersona(carga.datos.value?.novedades ?? []))),
  };
}

/** Lo que se marcó y se escribió en la grilla y todavía no se manda. */
function usarMarcasPendientes(yaRegistradas: Ref<Celdas>, personas: Ref<Trabajador[]>) {
  const avisos = usarAvisos();
  const celdas = ref<Celdas>({});
  const pincel = ref<Pincel>('dia');
  const extras = ref<Record<string, ExtrasDelDia>>({});
  const fechaDeExtras = ref('');

  function marcar(clave: string, pincelPropio?: Pincel): void {
    if (yaRegistradas.value[clave]) return;
    const elegido = pincelPropio ?? pincel.value;
    const persona = personas.value.find((p) => p.id === clave.split('|')[0]);
    if (persona && !pincelAplica(elegido, cobraPorDia(persona))) {
      avisos.error(avisoDeSueldo(persona.nombre));
      return;
    }
    celdas.value = aplicarPincel(celdas.value, clave, elegido);
  }

  function descartar(): void {
    celdas.value = {};
    extras.value = {};
  }

  return { celdas, pincel, extras, fechaDeExtras, marcar, descartar };
}

type Marcas = ReturnType<typeof usarMarcasPendientes>;

interface EntradaDelEnvio {
  planillaId: string;
  planilla: ComputedRef<Planilla | null>;
  personas: ComputedRef<Trabajador[]>;
  marcas: Marcas;
  conceptos: ComputedRef<ConceptosDeCaptura>;
  recargar: () => Promise<void>;
}

/** Las novedades que salen de lo marcado y los problemas que impiden mandarlas (conceptos que faltan, números mal escritos). */
function usarNovedadesPorMandar({ planilla, personas, marcas, conceptos }: EntradaDelEnvio) {
  const fechaDeExtras = computed(() => marcas.fechaDeExtras.value || (planilla.value?.hasta ?? ''));
  const nuevas = computed(() =>
    novedadesDeLaGrilla(
      { celdas: marcas.celdas.value, extras: { fecha: fechaDeExtras.value, porPersona: marcas.extras.value } },
      conceptos.value,
    ),
  );
  const problemas = computed(() => {
    const capturadas = personas.value.map((p) => ({
      nombre: p.nombre,
      marca: null,
      extras: marcas.extras.value[p.id] ?? SIN_EXTRAS,
    }));
    return problemasDeLaCaptura(capturadas, conceptos.value);
  });
  return { nuevas, problemas, demasiadas: computed(() => novedadesDeMas(nuevas.value.length)) };
}

/** El envío de todo lo marcado junto (todo o nada); al terminar vacía lo pendiente y trae la grilla otra vez. */
function usarEnvioDeLaGrilla(entrada: EntradaDelEnvio) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const porMandar = usarNovedadesPorMandar(entrada);
  const { nuevas, problemas } = porMandar;

  async function guardar(): Promise<void> {
    if (!nuevas.value.length || problemas.value.length) return;
    const cuantas = nuevas.value.length;
    const deLoGuardado = await enviarConAvisos(enviar, () =>
      apiNovedades.registrarEnLaPlanilla(entrada.planillaId, nuevas.value),
    );
    if (!deLoGuardado) return;
    avisos.exito(`Se guardaron ${cuantas} ${cuantas === 1 ? 'novedad' : 'novedades'}.`);
    deLoGuardado.forEach(avisos.info);
    entrada.marcas.descartar();
    await entrada.recargar();
  }

  return { ...porMandar, enviando, guardar };
}

/**
 * La grilla de novedades de una planilla en borrador: se marcan días, medios días y faltas con un pincel, se escriben las
 * horas extra y las unidades de cada persona, y todo se manda junto (todo o nada).
 */
export function usarCapturaDeNovedades(planillaId: string) {
  const datos = usarDatosDeLaGrilla(planillaId);
  const conceptos = usarConceptosDeCaptura();
  const marcas = usarMarcasPendientes(datos.yaRegistradas, datos.personas);
  const envio = usarEnvioDeLaGrilla({
    planillaId,
    planilla: datos.planilla,
    personas: datos.personas,
    marcas,
    conceptos: conceptos.elegidos,
    recargar: datos.recargar,
  });
  return { ...datos, ...marcas, ...envio, conceptos };
}
