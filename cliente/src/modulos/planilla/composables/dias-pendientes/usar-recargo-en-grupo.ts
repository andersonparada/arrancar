import { computed, ref, type Ref } from 'vue';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { PorAtender } from '../../servicios/dias-de-cuadrilla.tipos';
import { MOTIVO_DEL_RECARGO } from './edicion-de-atencion';
import { avisosConNombres, type GrupoDeRecargo, type ResultadoDelGrupo } from './recargo-en-grupo';

export interface EdicionDelGrupo {
  grupo: GrupoDeRecargo;
  /** Las revisiones marcadas; vienen todas. */
  elegidas: string[];
  motivo: string;
}

const LARGO_MINIMO_DEL_MOTIVO = 10;

function faltaEnElGrupo({ elegidas, motivo }: EdicionDelGrupo): string | null {
  if (!elegidas.length) return 'Marque al menos una persona.';
  const escrito = motivo.trim();
  return escrito && escrito.length < LARGO_MINIMO_DEL_MOTIVO ? 'El motivo lleva al menos 10 letras.' : null;
}

/**
 * Una solicitud por persona y **en fila**: todas toman el mismo día. Cada una deja su propio rastro; si el servidor
 * rechaza a alguien, se dice a quién y por qué y las demás quedan atendidas.
 */
export async function atenderEnFila(pendientes: readonly PorAtender[], motivo: string) {
  const resultado = {
    listas: 0,
    rechazados: [] as ResultadoDelGrupo['rechazados'],
    avisos: new Map<string, string[]>(),
  };
  for (const { revisionId, nombre } of pendientes) {
    try {
      const { avisos } = await apiDiasDeCuadrilla.atender(revisionId!, { atencion: 'pagada_con_recargo', motivo });
      resultado.listas += 1;
      for (const { mensaje } of avisos)
        resultado.avisos.set(mensaje, [...(resultado.avisos.get(mensaje) ?? []), nombre]);
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
      resultado.rechazados.push({ nombre, mensaje });
    }
  }
  return { ...resultado, avisos: avisosConNombres(resultado.avisos) };
}

async function atenderElGrupo({ grupo, elegidas, motivo }: EdicionDelGrupo) {
  const marcadas = grupo.pendientes.filter((p) => elegidas.includes(p.revisionId!));
  return atenderEnFila(marcadas, motivo.trim() || MOTIVO_DEL_RECARGO);
}

interface Estado {
  edicion: Ref<EdicionDelGrupo | null>;
  resultado: Ref<ResultadoDelGrupo | null>;
  enviando: Ref<boolean>;
}

/** La ventana «Pagar con recargo» a varias personas; `calculada` dice si habrá que calcular de nuevo. */
export function usarRecargoEnGrupo(calculada: () => boolean, alGuardar: () => Promise<unknown>) {
  const estado: Estado = { edicion: ref(null), resultado: ref(null), enviando: ref(false) };
  const falta = computed(() => (estado.edicion.value ? faltaEnElGrupo(estado.edicion.value) : null));

  function abrir(grupo: GrupoDeRecargo): void {
    estado.resultado.value = null;
    estado.edicion.value = { grupo, elegidas: grupo.pendientes.map((p) => p.revisionId!), motivo: '' };
  }

  async function guardar(): Promise<void> {
    const actual = estado.edicion.value;
    if (!actual || estado.enviando.value || falta.value) return;
    estado.enviando.value = true;
    try {
      const recalcular = calculada();
      const hecho = await atenderElGrupo(actual);
      estado.resultado.value = { ...hecho, recalcular: recalcular && hecho.listas > 0 };
      await alGuardar();
    } finally {
      estado.enviando.value = false;
    }
  }

  const cerrar = () => void (estado.enviando.value || (estado.edicion.value = null));
  return { ...estado, falta, abrir, guardar, cerrar };
}
