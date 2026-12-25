import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { aFechaIso } from '@/modulos/core/utilidades/periodos-de-reporte';
import { apiDineroGuardado } from '../../servicios/dinero-guardado.api';
import type { SalidaDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import {
  destinosDisponibles,
  edicionDeSalida,
  erroresDeSalida,
  pideMotivo,
  resumenDeSalida,
  solicitudDeSalida,
  type EdicionDeSalida,
} from './edicion-de-salida';

/** Los conceptos de gasto, por nombre. */
function usarConceptos() {
  const avisos = usarAvisos();
  const conceptos = ref<{ id: string; nombre: string }[]>([]);
  async function cargar(): Promise<void> {
    try {
      const recibidos = await apiDineroGuardado.conceptos();
      conceptos.value = [...recibidos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo traer la lista de gastos.');
    }
  }
  const opciones = computed(() => conceptos.value.map(({ id, nombre }) => ({ valor: id, texto: nombre })));
  const nombreDe = (id: string | null) => conceptos.value.find((concepto) => concepto.id === id)?.nombre ?? null;
  return { opciones, nombreDe, cargar };
}

function usarVentanaDeSalida(hoy: () => string, alTerminar: () => unknown) {
  let clave: string = crypto.randomUUID();
  const ventana = usarVentanaDeAccion<EdicionDeSalida, SalidaDeDinero>({
    inicial: edicionDeSalida,
    validar: (edicion) => erroresDeSalida(edicion, hoy()),
    enviar: (edicion) => apiDineroGuardado.darSalida(solicitudDeSalida(edicion, clave)),
    exito: (salida) => `Salida ${salida.numero} anotada por ${formatearMonto(salida.efectivo)}.`,
    alTerminar,
  });
  const abrir = (): void => {
    clave = crypto.randomUUID();
    ventana.abrir();
  };
  return { ...ventana, abrir };
}

/** Revisa lo escrito, confirma con el resumen y envía. */
function guardarConResumen(
  ventana: ReturnType<typeof usarVentanaDeSalida>,
  { hoy, nombreDe }: { hoy: () => string; nombreDe: (id: string | null) => string | null },
) {
  const avisos = usarAvisos();
  return async function guardar(): Promise<void> {
    const edicion = ventana.edicion.value;
    ventana.errores.value = erroresDeSalida(edicion, hoy());
    if (Object.keys(ventana.errores.value).length > 0) return;
    const aceptado = await avisos.confirmar({
      titulo: 'Confirmar la salida',
      mensaje: resumenDeSalida(edicion, nombreDe(edicion.conceptoId)),
      textoConfirmar: 'Anotar la salida',
    });
    if (aceptado) await ventana.guardar();
  };
}

/** «Anotar una salida», con sus conceptos de gasto y los destinos que admite la empresa. */
export function usarSalida(alTerminar: () => unknown) {
  const sesion = usarSesion();
  const hoy = () => aFechaIso(new Date());
  const conceptos = usarConceptos();
  const ventana = usarVentanaDeSalida(hoy, alTerminar);

  return {
    ...ventana,
    guardar: guardarConResumen(ventana, { hoy, nombreDe: conceptos.nombreDe }),
    conceptos: conceptos.opciones,
    destinos: computed(() => destinosDisponibles(sesion.moduloActivo('bancos'))),
    motivoObligatorio: computed(() => pideMotivo(ventana.edicion.value, hoy())),
    abrir: async (): Promise<void> => {
      ventana.abrir();
      await conceptos.cargar();
    },
  };
}
