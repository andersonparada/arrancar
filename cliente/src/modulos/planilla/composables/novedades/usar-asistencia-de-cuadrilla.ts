import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiGruposDePago, type GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { enviarConAvisos } from './avisos-de-lo-guardado';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';
import { apiReferenciasDePlanilla, type LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';
import { apiTrabajadores, type Trabajador } from '../../servicios/trabajadores.api';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import {
  filasConCambios,
  filasDeAsistencia,
  marcarATodas,
  novedadesDeAsistencia,
  resumenDeAsistencia,
  sinMarcar,
  type FilaDeAsistencia,
} from './edicion-de-asistencia';
import { usarClaveDeEnvio } from './clave-de-envio';
import { problemasDeLaCaptura, type Marca } from './novedades-de-captura';
import { usarConceptosDeCaptura } from './usar-conceptos-de-captura';

const SIN_TRABAJADORES: Trabajador[] = [];
const SIN_GRUPOS: GrupoDePago[] = [];
const SIN_LOCALIDADES: LocalidadParaElegir[] = [];

/** Las personas, los grupos y las localidades: los grupos y las localidades son ayuda para elegir y pueden faltar. */
function usarListasDeAsistencia(fecha: Ref<string>) {
  const siFallaPersonas = 'No se pudo cargar la lista de personas.';
  // Quien todavía no había entrado (o ya se había ido) ese día no sale ni cuenta como pendiente.
  const personas = usarCarga(() => apiTrabajadores.listarEnFecha(fecha.value), SIN_TRABAJADORES, siFallaPersonas);
  watch(fecha, personas.cargar);
  const grupos = usarCarga(
    () => apiGruposDePago.listar().catch(() => SIN_GRUPOS),
    SIN_GRUPOS,
    'No se pudieron cargar los grupos.',
  );
  const localidades = usarCarga(
    () => apiReferenciasDePlanilla.localidades().catch(() => SIN_LOCALIDADES),
    SIN_LOCALIDADES,
    'No se pudieron cargar las localidades.',
  );
  const cargando = computed(() => personas.cargando.value || grupos.cargando.value);
  return { personas: personas.datos, grupos: grupos.datos, localidades: localidades.datos, cargando };
}

/** Lo ya registrado de un grupo en una fecha; vacío mientras no hay grupo. */
function usarRegistradasDelDia(grupoDePagoId: Ref<string | null>, fecha: Ref<string>) {
  const registradas = ref<Novedad[]>([]);

  async function cargar(): Promise<void> {
    const grupo = grupoDePagoId.value;
    const filtro = { grupoDePagoId: grupo ?? '', desde: fecha.value, hasta: fecha.value };
    registradas.value = grupo ? await apiNovedades.listar(filtro).catch(() => []) : [];
  }

  watch([grupoDePagoId, fecha], cargar, { immediate: true });
  return { registradas, cargar };
}

/** La lista de personas del día elegido; si cambia el día, el grupo o lo registrado, se arma de nuevo. */
function usarFilasDelDia(listas: ReturnType<typeof usarListasDeAsistencia>, fecha: Ref<string>) {
  const grupoDePagoId = ref<string | null>(null);
  const localidadId = ref<string | null>(null);
  const filas = ref<FilaDeAsistencia[]>([]);
  const dia = usarRegistradasDelDia(grupoDePagoId, fecha);

  watch([listas.personas, dia.registradas, grupoDePagoId, localidadId], () => {
    const datos = { trabajadores: listas.personas.value, registradas: dia.registradas.value };
    filas.value = filasDeAsistencia(datos, { grupoDePagoId: grupoDePagoId.value, localidadId: localidadId.value });
  });
  // Con un solo grupo no hay nada que elegir.
  watch(listas.grupos, (lista) => (grupoDePagoId.value ??= lista.length === 1 ? (lista[0]?.id ?? null) : null));
  return { fecha, grupoDePagoId, localidadId, filas, recargarElDia: dia.cargar };
}

const confirmacionDeAsistencia = (fecha: string, filas: Parameters<typeof resumenDeAsistencia>[0]) => ({
  titulo: 'Guardar la asistencia',
  mensaje: `Se anota la asistencia del ${formatearFecha(fecha)}: ${resumenDeAsistencia(filas)}.`,
  textoConfirmar: 'Guardar',
});

/** Lo que se manda: las novedades del día, lo que lo impide y el envío, con la confirmación y el resumen. */
function usarEnvioDeAsistencia(
  dia: ReturnType<typeof usarFilasDelDia>,
  conceptos: ReturnType<typeof usarConceptosDeCaptura>,
) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const { filas, fecha } = dia;
  const claves = usarClaveDeEnvio();
  const novedades = computed(() =>
    novedadesDeAsistencia(filas.value, { fecha: fecha.value, conceptos: conceptos.elegidos.value }),
  );
  const problemas = computed(() => problemasDeLaCaptura(filasConCambios(filas.value), conceptos.elegidos.value));

  async function guardar(): Promise<void> {
    if (!novedades.value.length || problemas.value.length) return;
    if (!(await avisos.confirmar(confirmacionDeAsistencia(fecha.value, filas.value)))) return;
    const clave = claves.para(novedades.value);
    const deLoGuardado = await enviarConAvisos(enviar, () => apiNovedades.registrarDeCampo(novedades.value, clave));
    if (!deLoGuardado) return;
    claves.olvidar();
    avisos.exito('Asistencia guardada.');
    deLoGuardado.forEach(avisos.info);
    await dia.recargarElDia();
  }

  return { enviando, problemas, novedades, guardar };
}

/**
 * «Asistencia de la cuadrilla» en el celular: se elige el día y el grupo, se toca a cada persona (día, medio día o
 * falta), se anotan horas extra y unidades, y se manda todo junto. Lo que ya está registrado ese día se ve y no se repite.
 */
export function usarAsistenciaDeCuadrilla() {
  const fecha = ref(fechaDeHoy());
  const listas = usarListasDeAsistencia(fecha);
  const conceptos = usarConceptosDeCaptura();
  const dia = usarFilasDelDia(listas, fecha);
  const { filas } = dia;

  return {
    ...dia,
    ...listas,
    ...usarEnvioDeAsistencia(dia, conceptos),
    conceptos,
    sinMarcar: computed(() => sinMarcar(filas.value)),
    resumen: computed(() => resumenDeAsistencia(filas.value)),
    marcarATodas: (marca: Marca) => marcarATodas(filas.value, marca),
  };
}
