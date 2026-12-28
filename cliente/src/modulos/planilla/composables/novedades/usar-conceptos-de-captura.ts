import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiConceptos, type Concepto } from '../../servicios/conceptos.api';
import type { MotivoDeAusencia } from '../../servicios/novedades.api';
import { conceptosPorForma, type ConceptosDeCaptura } from './novedades-de-captura';

const SIN_CONCEPTOS: Concepto[] = [];

/** Si hay un solo concepto posible, queda elegido: es un toque menos para quien captura. */
export function elegirElUnico(opciones: { valor: string }[], actual: string | null): string | null {
  if (actual && opciones.some((o) => o.valor === actual)) return actual;
  return opciones.length === 1 ? (opciones[0]?.valor ?? null) : null;
}

/** Por qué no llegaron los conceptos: que no se crea que faltan cuando lo que falta es el permiso o la señal. */
export function falloDeConceptos(estado: number | undefined): string {
  return estado === 403
    ? 'No tiene permiso para ver los conceptos de pago: pida a quien administra los usuarios que agregue «Ver los conceptos de la planilla» a su rol.'
    : 'No se pudieron cargar los conceptos de pago. Revise la señal y vuelva a abrir la pantalla.';
}

/** Trae los conceptos; si falla, las listas quedan vacías y `fallo` dice por qué. */
function usarCargaDeConceptos() {
  const fallo = ref('');
  const { puede } = usarSesion();
  const pedir = async () => {
    fallo.value = '';
    // Sin el permiso no se pide (el servidor respondería 403); se explica igual.
    if (!puede('planilla.conceptos.ver')) {
      fallo.value = falloDeConceptos(403);
      return SIN_CONCEPTOS;
    }
    try {
      return await apiConceptos.listar();
    } catch (error) {
      fallo.value = falloDeConceptos(error instanceof ErrorApi ? error.estado : undefined);
      return SIN_CONCEPTOS;
    }
  };
  const carga = usarCarga(pedir, SIN_CONCEPTOS, 'No se pudieron cargar los conceptos.');
  return { datos: carga.datos, cargando: carga.cargando, fallo };
}

const opcionesDe = (conceptos: Concepto[]) => ({
  dia: conceptosPorForma(conceptos, 'por_dia'),
  horas: conceptosPorForma(conceptos, 'por_hora'),
  unidades: conceptosPorForma(conceptos, 'por_unidad'),
});

/**
 * Los conceptos con los que se pagan los días, las horas extra y las unidades, y el motivo de las faltas. Sin permiso
 * para ver los conceptos las listas salen vacías y la pantalla lo explica.
 */
export function usarConceptosDeCaptura() {
  const carga = usarCargaDeConceptos();
  const opciones = computed(() => opcionesDe(carga.datos.value));
  const dia = ref<string | null>(null);
  const horas = ref<string | null>(null);
  const unidades = ref<string | null>(null);
  const motivo = ref<MotivoDeAusencia>('injustificada');

  watch(opciones, (todas) => {
    dia.value = elegirElUnico(todas.dia, dia.value);
    horas.value = elegirElUnico(todas.horas, horas.value);
    unidades.value = elegirElUnico(todas.unidades, unidades.value);
  });
  const elegidos = computed<ConceptosDeCaptura>(() => ({
    dia: dia.value,
    horas: horas.value,
    unidades: unidades.value,
    motivoDeAusencia: motivo.value,
  }));
  const { cargando, fallo } = carga;
  return { opciones, dia, horas, unidades, motivo, elegidos, cargando, fallo };
}
