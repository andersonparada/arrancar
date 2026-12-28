import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiConceptos, type Concepto } from '../../servicios/conceptos.api';
import { apiGruposDePago, type GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { apiTrabajadores, type Trabajador } from '../../servicios/trabajadores.api';

const SIN_CONCEPTOS: Concepto[] = [];
const SIN_GRUPOS: GrupoDePago[] = [];
const SIN_PERSONAS: Trabajador[] = [];

/** Sin el permiso no se piden: el servidor respondería 403. */
function traerConceptos(): () => Promise<Concepto[]> {
  const puede = usarSesion().puede('planilla.conceptos.ver');
  return async () => (puede ? apiConceptos.listar().catch(() => SIN_CONCEPTOS) : SIN_CONCEPTOS);
}

/**
 * Los nombres del grupo, de los conceptos y de las personas son una ayuda de lectura: si quien mira no puede ver esas
 * listas, la pantalla sigue funcionando y muestra el código o un texto general.
 */
export function usarNombresDePlanilla() {
  const conceptos = usarCarga(traerConceptos(), SIN_CONCEPTOS, 'No se pudieron cargar los conceptos.');
  const grupos = usarCarga(
    () => apiGruposDePago.listar().catch(() => SIN_GRUPOS),
    SIN_GRUPOS,
    'No se pudieron cargar los grupos.',
  );
  const personas = usarCarga(
    () => apiTrabajadores.listar().catch(() => SIN_PERSONAS),
    SIN_PERSONAS,
    'No se pudieron cargar las personas.',
  );
  const deConcepto = computed(() => new Map(conceptos.datos.value.map((c) => [c.id, c.nombreEnRecibo ?? c.nombre])));
  const dePersona = computed(() => new Map(personas.datos.value.map((p) => [p.id, p.nombre])));

  return {
    /** Las listas completas, para las ventanas que piden elegir una persona o un concepto. */
    listas: { conceptos: conceptos.datos, personas: personas.datos },
    nombreDelConcepto: (id: string, codigo: string): string => deConcepto.value.get(id) ?? codigo,
    nombreDelGrupo: (id: string): string => grupos.datos.value.find((g) => g.id === id)?.nombre ?? 'Grupo de pago',
    nombreDeLaPersona: (id: string): string => dePersona.value.get(id) ?? 'Persona',
  };
}
