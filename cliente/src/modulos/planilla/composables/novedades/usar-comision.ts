import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { Concepto } from '../../servicios/conceptos.api';
import { apiNovedades } from '../../servicios/novedades.api';
import type { Planilla } from '../../servicios/planillas.api';
import type { Trabajador } from '../../servicios/trabajadores.api';
import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import {
  comisionCerrada,
  comisionNueva,
  comisionPorPagar,
  conceptosDeComision,
  datosDeLaComision,
  problemasDeLaComision,
} from './edicion-de-comision';

interface Listas {
  conceptos: Ref<Concepto[]>;
  personas: Ref<Trabajador[]>;
}

/** Anotar la comisión de una persona en una planilla en borrador (PL-COM). */
export function usarComision(planilla: Ref<Planilla | null>, listas: Listas, recargar: () => Promise<void>) {
  const sesion = usarSesion();
  const accion = usarAccionConVentana({
    cerrada: comisionCerrada,
    validar: problemasDeLaComision,
    enviar: (edicion) => apiNovedades.registrarEnLaPlanilla(planilla.value?.id ?? '', [datosDeLaComision(edicion)]),
    exito: () => 'Comisión anotada: entra al calcular la planilla.',
    alTerminar: recargar,
  });
  const conceptos = computed(() => conceptosDeComision(listas.conceptos.value));
  const personas = computed(() =>
    listas.personas.value.filter((p) => p.activo && p.grupoDePagoId === planilla.value?.grupoDePagoId),
  );
  const puede = computed(() => sesion.puede('planilla.montos.ver') && sesion.puede('planilla.novedades.crear'));
  const porPagar = computed(() => comisionPorPagar(accion.edicion.value));
  const periodo = () => ({ desde: planilla.value?.desde ?? '', hasta: planilla.value?.hasta ?? '' });
  const abrir = () => accion.abrir(comisionNueva(periodo(), conceptos.value));
  return { ...accion, conceptos, personas, puede, porPagar, abrir };
}
