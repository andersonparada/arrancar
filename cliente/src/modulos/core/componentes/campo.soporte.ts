import { createRenderer, type Component } from 'vue';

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
  oyentes: Record<string, Array<(evento: unknown) => void>>;
  addEventListener: (nombre: string, oyente: (evento: unknown) => void) => void;
  removeEventListener: () => void;
  setCustomValidity: () => void;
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
  };
}

/** Los `oninput` que Vue pone por `patchProp` se suman a los que se ponen con `addEventListener`. */
function ponerPropiedad(...[nodo, clave, , valor]: [CampoFalso, string, unknown, unknown]): void {
  const evento = { onInput: 'input', onFocus: 'focus', onBlur: 'blur', onSubmit: 'submit' }[clave];
  if (evento) nodo.addEventListener(evento, valor as (evento: unknown) => void);
  else if (clave === 'value') nodo.value = valor === null || valor === undefined ? '' : String(valor);
  else if (clave === 'type') nodo.type = String(valor);
  else if (clave === 'aria-invalid') nodo.invalido = valor === true || valor === 'true';
}

export function montarCampo(componente: Component, formularios: CampoFalso[] = []): CampoFalso[] {
  const campos: CampoFalso[] = [];
  const { createApp } = createRenderer<CampoFalso, CampoFalso>({
    patchProp: ponerPropiedad,
    insert: () => undefined,
    remove: () => undefined,
    createElement: (etiqueta) => {
      const nodo = campoFalso(etiqueta);
      if (etiqueta === 'input') campos.push(nodo);
      if (etiqueta === 'form') formularios.push(nodo);
      return nodo;
    },
    createText: () => campoFalso('#texto'),
    createComment: () => campoFalso('#comentario'),
    setText: () => undefined,
    setElementText: () => undefined,
    parentNode: () => null,
    nextSibling: () => null,
  });
  createApp(componente).mount(campoFalso('raiz'));
  return campos;
}

/** Como el navegador al teclear: cambia el `value` del campo y avisa con `input`. */
export function teclear(campo: CampoFalso, texto: string): void {
  campo.value = texto;
  for (const oyente of campo.oyentes.input ?? []) oyente({ target: campo });
}

/** Como el navegador al entrar en el campo o salir de él. */
export function avisar(campo: CampoFalso, evento: 'focus' | 'blur'): void {
  for (const oyente of campo.oyentes[evento] ?? []) oyente({ target: campo });
}
