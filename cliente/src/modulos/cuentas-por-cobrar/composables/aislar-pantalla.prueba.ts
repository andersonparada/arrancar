import { describe, expect, it } from 'vitest';
import { aislarDe, type NodoAislable } from './aislar-pantalla';

function nodo(hijos: NodoAislable[] = [], inert = false): NodoAislable {
  const creado: NodoAislable = { parentElement: null, children: hijos, inert };
  hijos.forEach((hijo) => (hijo.parentElement = creado));
  return creado;
}

describe('aislarDe', () => {
  it('deja inertes los hermanos de la pantalla y de sus ancestros, incluidas las ventanas fuera de la página', () => {
    const bloqueo = nodo();
    const pagina = nodo([nodo(), bloqueo]);
    const app = nodo([pagina]);
    const ventanaDeCobro = nodo();
    const cuerpo = nodo([app, ventanaDeCobro]);

    aislarDe(bloqueo);

    expect(ventanaDeCobro.inert).toBe(true);
    expect(pagina.children[0]!.inert).toBe(true);
    expect(bloqueo.inert).toBe(false);
    expect(pagina.inert).toBe(false);
    expect(app.inert).toBe(false);
    expect(cuerpo.inert).toBe(false);
  });

  it('al liberar vuelve todo a como estaba, sin tocar lo que ya era inerte', () => {
    const yaInerte = nodo([], true);
    const bloqueo = nodo();
    const ventana = nodo();
    nodo([nodo([bloqueo, yaInerte]), ventana]);

    aislarDe(bloqueo)();

    expect(ventana.inert).toBe(false);
    expect(yaInerte.inert).toBe(true);
  });
});
