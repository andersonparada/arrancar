import { ref } from 'vue';
import { describe, expect, it } from 'vitest';
import { edicionCerrada } from './edicion-de-formato-de-cheque';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import { formatoEditable } from './formato-editable';
import { usarEditorDeFormato } from './usar-editor-de-formato';

describe('formatoEditable', () => {
  it('lo que escribe el editor llega a edicion.formato', () => {
    const edicion = ref({ ...edicionCerrada(), formato: formatoDeEjemplo() });
    const formato = formatoEditable(edicion);
    const base = formatoDeEjemplo();
    const editor = usarEditorDeFormato({
      formato: formato as never,
      capa: () => 'cuenta',
      deAbajo: () => base,
      soloLectura: () => false,
    });
    const antes = edicion.value.formato?.desplazamiento.xMm;
    formato.value = { ...formatoDeEjemplo(), desplazamiento: { xMm: 7, yMm: 0 } };
    expect(edicion.value.formato?.desplazamiento.xMm).toBe(7);
    expect(antes).not.toBe(7);
    expect(editor).toBeDefined();
  });
});
