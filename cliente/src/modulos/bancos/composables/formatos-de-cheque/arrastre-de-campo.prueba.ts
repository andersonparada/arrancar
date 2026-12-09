import { describe, expect, it } from 'vitest';
import { ArrastreDeCampo, textoDelArrastre } from './arrastre-de-campo';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import { PIXELES_POR_MM } from './estilos-de-impresion-de-cheque';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';

/** Un marco sin navegador: recibe y reparte eventos del puntero. */
class MarcoFalso extends EventTarget {
  capturas: number[] = [];
  closest() {
    return { focus: () => undefined };
  }
  setPointerCapture(id: number) {
    this.capturas.push(id);
  }
}

/** Un evento con sus datos puestos (las propiedades del evento real no se pueden asignar, se definen). */
function puntero(tipo: string, datos: Record<string, unknown>): Event {
  const evento = new Event(tipo);
  for (const [clave, valor] of Object.entries(datos)) Object.defineProperty(evento, clave, { value: valor });
  return evento;
}

function armar(escala = 1) {
  const marco = new MarcoFalso();
  const vistas: FormatoDeCheque[] = [];
  const terminados: (FormatoDeCheque | null)[] = [];
  const arrastre = new ArrastreDeCampo({
    formatoActual: () => formatoDeEjemplo(),
    escala: () => escala,
    alPrevisualizar: (formato) => vistas.push(formato),
    alTerminar: (formato) => terminados.push(formato),
  });
  const empezar = (extra: Record<string, unknown> = {}, modo: 'mover' | 'ancho' = 'mover') =>
    arrastre.iniciar(
      puntero('pointerdown', {
        currentTarget: marco,
        pointerType: 'mouse',
        button: 0,
        pointerId: 7,
        clientX: 100,
        clientY: 100,
        preventDefault: () => undefined,
        ...extra,
      }) as PointerEvent,
      { clave: 'beneficiario', modo },
    );
  const mover = (dxPx: number, dyPx: number) =>
    marco.dispatchEvent(puntero('pointermove', { clientX: 100 + dxPx, clientY: 100 + dyPx }));
  return { marco, arrastre, vistas, terminados, empezar, mover };
}

describe('ArrastreDeCampo', () => {
  it('mueve el campo en pasos de 0,5 mm y muestra la medida junto al cursor', () => {
    const { arrastre, vistas, empezar, mover } = armar();
    empezar();
    mover(PIXELES_POR_MM * 4.2, PIXELES_POR_MM * -2);
    expect(vistas.at(-1)?.beneficiario).toMatchObject({ xMm: 29, yMm: 22 });
    expect(arrastre.estado.value?.texto).toBe('29 mm, 22 mm');
    expect(arrastre.activo).toBe(true);
  });

  it('soltar entrega el formato final y queda un solo paso', () => {
    const { arrastre, terminados, marco, empezar, mover } = armar();
    empezar();
    mover(PIXELES_POR_MM * 5, 0);
    marco.dispatchEvent(puntero('pointerup', {}));
    expect(terminados).toHaveLength(1);
    expect(terminados[0]?.beneficiario.xMm).toBe(30);
    expect(arrastre.activo).toBe(false);
  });

  it('Esc (cancelar) entrega null y deja de escuchar al marco', () => {
    const { arrastre, terminados, empezar, mover, vistas } = armar();
    empezar();
    mover(PIXELES_POR_MM * 5, 0);
    arrastre.cancelar();
    const vistasHastaAhora = vistas.length;
    mover(PIXELES_POR_MM * 9, 0);
    expect(terminados).toEqual([null]);
    expect(vistas).toHaveLength(vistasHastaAhora);
  });

  it('cancelar sin arrastre no hace nada', () => {
    const { arrastre, terminados } = armar();
    arrastre.cancelar();
    expect(terminados).toEqual([]);
  });

  it('con zoom de 200 % el mismo recorrido en píxeles mueve la mitad', () => {
    const { vistas, empezar, mover } = armar(2);
    empezar();
    mover(PIXELES_POR_MM * 10, 0);
    expect(vistas.at(-1)?.beneficiario.xMm).toBe(30);
  });

  it('el tirador cambia el ancho', () => {
    const { arrastre, vistas, empezar, mover } = armar();
    empezar({}, 'ancho');
    mover(PIXELES_POR_MM * 3, 0);
    expect(vistas.at(-1)?.beneficiario.anchoMm).toBe(108);
    expect(arrastre.estado.value?.texto).toBe('108 mm de ancho');
  });

  it('con el dedo no se arrastra (un toque solo elige) ni con otro botón', () => {
    const { arrastre, marco, empezar } = armar();
    empezar({ pointerType: 'touch' });
    empezar({ button: 2 });
    expect(arrastre.activo).toBe(false);
    expect(marco.capturas).toEqual([]);
  });

  it('captura el puntero al empezar', () => {
    const { marco, empezar } = armar();
    empezar();
    expect(marco.capturas).toEqual([7]);
  });
});

describe('texto del arrastre', () => {
  it('un campo que no existe no da texto', () => {
    expect(textoDelArrastre(formatoDeEjemplo(), 'talonFecha', 'mover')).toBe('');
  });
});
