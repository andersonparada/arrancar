import { createRenderer, nextTick, type Component } from 'vue';

/**
 * Monta un componente con un campo de verdad sin navegador: el renderizador crea nodos que se portan como el
 * `<input>` en lo que Vue usa (`value`, `type`, `addEventListener`), así el `v-model` o el `:value` del componente
 * corren tal cual.
 */
export interface CampoFalso {
  etiqueta: string;
  value: string;
  type?: string;
  /** El `aria-invalid` que el componente puso. */
  invalido?: boolean;
  /** El texto del elemento, la propiedad `open` de un `<details>` y si ya lo quitaron de la pantalla. */
  texto?: string;
  abierto?: boolean;
  quitado?: boolean;
  padre?: CampoFalso;
  oyentes: Record<string, Array<(evento: unknown) => void>>;
  addEventListener: (nombre: string, oyente: (evento: unknown) => void) => void;
  removeEventListener: () => void;
  setCustomValidity: () => void;
  /** Una ventana busca dentro de sí dónde poner el foco: aquí no hay nada que enfocar. */
  querySelector: () => null;
  focus: () => void;
  scrollIntoView: () => void;
  style: Record<string, string>;
  /** Las transiciones de una ventana que se abre ponen y quitan clases. */
  classList: { add: () => void; remove: () => void };
}

function campoFalso(etiqueta: string): CampoFalso {
  const oyentes: CampoFalso['oyentes'] = {};
  return {
    etiqueta,
    value: '',
    oyentes,
    addEventListener: (nombre, oyente) => void (oyentes[nombre] ??= []).push(oyente),
    removeEventListener: () => undefined,
    setCustomValidity: () => undefined,
    querySelector: () => null,
    focus: () => undefined,
    scrollIntoView: () => undefined,
    style: {},
    classList: { add: () => undefined, remove: () => undefined },
  };
}

const EVENTOS: Record<string, string> = {
  onInput: 'input',
  onFocus: 'focus',
  onBlur: 'blur',
  onSubmit: 'submit',
  onClick: 'click',
};

/** Las propiedades que las pruebas miran después. */
const PROPIEDADES: Record<string, (nodo: CampoFalso, valor: unknown) => void> = {
  value: (nodo, valor) => void (nodo.value = valor === null || valor === undefined ? '' : String(valor)),
  type: (nodo, valor) => void (nodo.type = String(valor)),
  open: (nodo, valor) => void (nodo.abierto = valor === true || valor === ''),
  'aria-invalid': (nodo, valor) => void (nodo.invalido = valor === true || valor === 'true'),
};

/** Los `oninput` que Vue pone por `patchProp` se suman a los que se ponen con `addEventListener`. */
function ponerPropiedad(...[nodo, clave, , valor]: [CampoFalso, string, unknown, unknown]): void {
  const evento = EVENTOS[clave];
  // Con un oyente propio y otro que llega por atributos, Vue los entrega en una lista.
  if (evento) [valor].flat().forEach((oyente) => nodo.addEventListener(evento, oyente as (evento: unknown) => void));
  else PROPIEDADES[clave]?.(nodo, valor);
}

const montados: Array<() => void> = [];

/** Quita lo montado, para que sus campos dejen de contar en la siguiente prueba. */
export function desmontarCampos(): void {
  montados.splice(0).forEach((desmontar) => desmontar());
}

export function montarCampo(
  componente: Component,
  formularios: CampoFalso[] = [],
  nodos: CampoFalso[] = [],
): CampoFalso[] {
  const campos: CampoFalso[] = [];
  const { createApp } = createRenderer<CampoFalso, CampoFalso>({
    patchProp: ponerPropiedad,
    insert: (nodo, padre) => void (nodo.padre = padre),
    remove: (nodo) => void (nodo.quitado = true),
    createElement: (etiqueta) => {
      const nodo = campoFalso(etiqueta);
      nodos.push(nodo);
      if (etiqueta === 'input') campos.push(nodo);
      if (etiqueta === 'form') formularios.push(nodo);
      return nodo;
    },
    createText: (texto) => {
      const nodo = { ...campoFalso('#texto'), texto };
      nodos.push(nodo);
      return nodo;
    },
    createComment: () => campoFalso('#comentario'),
    setText: (nodo, texto) => void (nodo.texto = texto),
    setElementText: (nodo, texto) => void (nodo.texto = texto),
    parentNode: () => null,
    nextSibling: () => null,
    // Adonde una ventana (`Teleport`) lleva su contenido.
    querySelector: () => campoFalso('body'),
  });
  const aplicacion = createApp(componente);
  aplicacion.mount(campoFalso('raiz'));
  montados.push(() => aplicacion.unmount());
  return campos;
}

/** Ni el nodo ni nada que lo contenga se ha quitado de la pantalla. */
export const sigueEnPantalla = (nodo: CampoFalso): boolean =>
  !nodo.quitado && (!nodo.padre || sigueEnPantalla(nodo.padre));

/** Como el navegador al teclear: cambia el `value` del campo y avisa con `input`. */
export function teclear(campo: CampoFalso, texto: string): void {
  campo.value = texto;
  for (const oyente of campo.oyentes.input ?? []) oyente({ target: campo });
}

/** Como el navegador al entrar en el campo o salir de él. */
export function avisar(campo: CampoFalso, evento: 'focus' | 'blur'): void {
  for (const oyente of campo.oyentes[evento] ?? []) oyente({ target: campo });
}

/** Teclea carácter por carácter, esperando a que la pantalla se vuelva a pintar en cada uno. */
export async function teclearPocoAPoco(campo: CampoFalso, texto: string): Promise<void> {
  for (let hasta = 1; hasta <= texto.length; hasta += 1) {
    teclear(campo, texto.slice(0, hasta));
    await nextTick();
  }
}

/** Todo lo que se lee hoy en la pantalla montada. */
export const textoEnPantalla = (nodos: CampoFalso[]): string =>
  nodos
    .filter((nodo) => !nodo.quitado)
    .map((nodo) => nodo.texto ?? '')
    .join(' ');
