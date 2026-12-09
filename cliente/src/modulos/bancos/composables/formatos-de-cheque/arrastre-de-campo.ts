import { ref } from 'vue';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { leerCampo } from './campos-del-formato';
import { arrastrarAncho, arrastrarCampo } from './movimiento-de-campos';

export type ModoDeArrastre = 'mover' | 'ancho';

/** Lo que se ve junto al cursor mientras se arrastra: la medida en milímetros. */
export interface EstadoDeArrastre {
  clave: string;
  modo: ModoDeArrastre;
  texto: string;
  /** Dónde está el cursor en la pantalla. */
  x: number;
  y: number;
}

/** Con quién habla el arrastre: el formato de partida, la escala de la vista y qué hacer con el resultado. */
export interface DestinoDelArrastre {
  /** El formato como está al empezar (el último paso del historial). */
  formatoActual: () => FormatoDeCheque;
  escala: () => number;
  alPrevisualizar: (formato: FormatoDeCheque) => void;
  /** Se soltó (`formato`) o se canceló con `Esc` (`null`). */
  alTerminar: (formato: FormatoDeCheque | null) => void;
}

/** El texto junto al cursor: la posición al mover y el ancho al estirar. */
export function textoDelArrastre(formato: FormatoDeCheque, clave: string, modo: ModoDeArrastre): string {
  const campo = leerCampo(formato, clave);
  if (!campo) return '';
  return modo === 'ancho' ? `${campo.anchoMm} mm de ancho` : `${campo.xMm} mm, ${campo.yMm} mm`;
}

interface InicioDeArrastre {
  formato: FormatoDeCheque;
  clave: string;
  origen: { xMm: number; yMm: number };
}

/** El formato con el campo donde lo dejaría el puntero (o con el ancho que daría el tirador). */
function formatoDelArrastre(
  modo: ModoDeArrastre,
  inicio: InicioDeArrastre,
  recorrido: { x: number; y: number; escala: number },
): FormatoDeCheque {
  if (modo === 'ancho') return arrastrarAncho(inicio, recorrido.x, recorrido.escala);
  return arrastrarCampo(inicio, recorrido, recorrido.escala);
}

type Manejadores = Record<'pointermove' | 'pointerup' | 'pointercancel', (evento: PointerEvent) => void>;

/** Escucha los tres eventos del puntero en el marco; devuelve cómo dejar de escucharlos. */
function escuchar(marco: HTMLElement, manejadores: Manejadores): () => void {
  const pares = Object.entries(manejadores) as [string, EventListener][];
  for (const [nombre, manejador] of pares) marco.addEventListener(nombre, manejador);
  return () => {
    for (const [nombre, manejador] of pares) marco.removeEventListener(nombre, manejador);
  };
}

/**
 * Arrastrar un campo con ratón o lápiz (Pointer Events con `setPointerCapture`) y estirar su ancho con el tirador. El
 * recorrido se calcula siempre desde el formato del inicio, así `Esc` solo tiene que volver a él. Con el dedo no se
 * arrastra: en pantalla chica se movería al desplazar la página, y un toque solo elige el campo.
 */
export class ArrastreDeCampo {
  /** Lo que se dibuja junto al cursor; `null` si no se está arrastrando. */
  readonly estado = ref<EstadoDeArrastre | null>(null);
  private cierre: (() => void) | null = null;

  constructor(private readonly destino: DestinoDelArrastre) {}

  iniciar(evento: PointerEvent, que: { clave: string; modo: ModoDeArrastre }): void {
    const marco = evento.currentTarget as HTMLElement;
    const formato = this.destino.formatoActual();
    const campo = leerCampo(formato, que.clave);
    if (evento.pointerType === 'touch' || evento.button !== 0 || !campo) return;
    evento.preventDefault();
    marco.closest<HTMLElement>('[data-clave]')?.focus();
    marco.setPointerCapture(evento.pointerId);
    const inicio = { formato, clave: que.clave, origen: { xMm: campo.xMm, yMm: campo.yMm } };
    let ultimo = formato;
    this.cierre = escuchar(marco, {
      pointermove: (siguiente) => {
        const recorrido = { x: siguiente.clientX - evento.clientX, y: siguiente.clientY - evento.clientY };
        ultimo = formatoDelArrastre(que.modo, inicio, { ...recorrido, escala: this.destino.escala() });
        const texto = textoDelArrastre(ultimo, que.clave, que.modo);
        this.estado.value = { ...que, texto, x: siguiente.clientX, y: siguiente.clientY };
        this.destino.alPrevisualizar(ultimo);
      },
      pointerup: () => this.terminar(ultimo),
      pointercancel: () => this.terminar(null),
    });
  }

  /** `Esc`: el campo vuelve adonde estaba. */
  cancelar(): void {
    this.terminar(null);
  }

  get activo(): boolean {
    return this.estado.value !== null;
  }

  private terminar(formato: FormatoDeCheque | null): void {
    if (!this.cierre) return;
    this.cierre();
    this.cierre = null;
    this.estado.value = null;
    this.destino.alTerminar(formato);
  }
}
