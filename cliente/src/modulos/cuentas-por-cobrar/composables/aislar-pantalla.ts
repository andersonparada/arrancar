/** Lo que se usa de un elemento del documento; en pruebas se reemplaza por una estructura simple. */
export interface NodoAislable {
  parentElement: NodoAislable | null;
  children: ArrayLike<NodoAislable>;
  inert: boolean;
}

/**
 * Deja inertes (sin foco, clics ni lectores de pantalla) todo el documento menos `pantalla` y sus ancestros. Sirve para que
 * las ventanas que se dibujan fuera de la página (cobro, autorización) tampoco se alcancen con Tab bajo el bloqueo.
 * @returns lo que devuelve todo a como estaba.
 */
export function aislarDe(pantalla: NodoAislable): () => void {
  const tocados: NodoAislable[] = [];
  for (let actual = pantalla; actual.parentElement; actual = actual.parentElement) {
    for (const hermano of Array.from(actual.parentElement.children)) {
      if (hermano === actual || hermano.inert) continue;
      hermano.inert = true;
      tocados.push(hermano);
    }
  }
  return () => tocados.forEach((nodo) => (nodo.inert = false));
}
