import { ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import type { OpcionesDeLaLinea } from '../../servicios/restos.api';
import { coberturasDeLaNota } from './notas-de-la-linea';
import type { CoberturaDeNota } from './textos-de-resto';
import { usarOpcionesDeLaLinea } from './usar-resto';

export interface VentanaDeNota {
  abierta: boolean;
  titulo: string;
  coberturas: CoberturaDeNota[];
  /** Lo que la nota cubriría con «Nunca llegó»; nulo si no se ofrece. */
  porNoLlegar: string | null;
}

/** A dónde lleva cada respuesta. */
export type DestinosDeLaNota = Record<CoberturaDeNota, (nota: LineaPorRecibir, opciones: OpcionesDeLaLinea) => unknown>;

const cerrada = (): VentanaDeNota => ({ abierta: false, titulo: '', coberturas: [], porNoLlegar: null });

/** «Aplicar la nota»: pregunta qué cubre la nota de crédito y abre lo que corresponde. */
export function usarAplicarNota(destinos: DestinosDeLaNota) {
  const sesion = usarSesion();
  const pedir = usarOpcionesDeLaLinea();
  const ventana = ref(cerrada());
  let elegida: { nota: LineaPorRecibir; opciones: OpcionesDeLaLinea } | null = null;

  async function abrir(nota: LineaPorRecibir): Promise<void> {
    const opciones = await pedir(nota.lineaId);
    if (!opciones) return;
    elegida = { nota, opciones };
    ventana.value = {
      abierta: true,
      titulo: `${nota.documento} · línea ${nota.numeroDeLinea}`,
      coberturas: coberturasDeLaNota(opciones, (permiso) => sesion.puede(permiso)),
      porNoLlegar: opciones.compensables[0]?.propuesta ?? null,
    };
  }

  function elegir(cobertura: CoberturaDeNota): void {
    ventana.value.abierta = false;
    if (elegida) void destinos[cobertura](elegida.nota, elegida.opciones);
  }

  return { ventana, abrir, elegir, cerrar: () => (ventana.value.abierta = false) };
}
