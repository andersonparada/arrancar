import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiConceptos } from '../../servicios/conceptos.api';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { PorAtender, RespuestaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import { apiNovedades } from '../../servicios/novedades.api';
import * as atencion from './edicion-de-atencion';

interface Opcion {
  valor: string;
  texto: string;
}

/** Con qué se puede pagar aparte: los conceptos de monto y lo que esa persona ya tiene anotado a mano. */
function usarOpcionesDePago() {
  const { puede } = usarSesion();
  const conceptos = ref<Opcion[]>([]);
  const novedades = ref<Opcion[]>([]);

  async function cargar({ trabajadorId }: PorAtender): Promise<void> {
    conceptos.value = [];
    novedades.value = [];
    if (puede('planilla.conceptos.ver')) {
      const todos = await apiConceptos.listar().catch(() => []);
      conceptos.value = todos
        .filter((c) => c.activo && c.tipo === 'ingreso' && c.formaDeCalculo === 'monto_fijo')
        .map((c) => ({ valor: c.id, texto: c.nombre }))
        .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
    }
    if (puede('planilla.novedades.ver')) {
      const suyas = await apiNovedades.listar({ trabajadorId }).catch(() => []);
      novedades.value = suyas
        .filter((n) => n.clase === 'monto' && n.estado === 'vigente' && n.origen === 'manual')
        .map((n) => ({ valor: n.id, texto: `${formatearFecha(n.fecha)} · ${formatearMonto(n.monto ?? '0')}` }));
    }
  }

  return { conceptos, novedades, cargar };
}

function mandar(actual: atencion.EdicionDeAtencion) {
  const { asistenciaId, revisionId } = actual.pendiente;
  return actual.tipo === 'sin_trabajo'
    ? apiDiasDeCuadrilla.sinTrabajo(asistenciaId, actual.motivo.trim())
    : apiDiasDeCuadrilla.atender(revisionId!, atencion.atencionAEnviar(actual));
}

/** La ventana «Atender» y «No se le dio trabajo»; lo que advierte el servidor queda a la vista hasta cerrarla. */
export function usarAtencion(alGuardar: () => Promise<unknown>) {
  const edicion = ref<atencion.EdicionDeAtencion | null>(null);
  const avisos = ref<RespuestaDelDia['avisos'] | null>(null);
  const opciones = usarOpcionesDePago();
  const { enviando, errores, enviar } = usarFormulario();
  const falta = computed(() => (edicion.value ? atencion.queFaltaAlAtender(edicion.value) : null));

  async function abrir(tipo: atencion.EdicionDeAtencion['tipo'], pendiente: PorAtender): Promise<void> {
    avisos.value = null;
    errores.value = {};
    edicion.value = atencion.atencionNueva(tipo, pendiente);
    if (tipo === 'revision') await opciones.cargar(pendiente);
  }

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    if (!actual || enviando.value || falta.value) return;
    await enviar(async () => {
      avisos.value = (await mandar(actual)).avisos;
      await alGuardar();
    });
  }

  const cerrar = () => void (edicion.value = null);
  const { conceptos, novedades } = opciones;
  return { edicion, avisos, falta, enviando, errores, conceptos, novedades, abrir, guardar, cerrar };
}

export type AtencionEnUso = ReturnType<typeof usarAtencion>;
