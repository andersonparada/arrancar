import { ref } from 'vue';
import { describe, expect, it } from 'vitest';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import { accionDeTecla } from './teclas-del-editor';
import { usarEditorDeFormato } from './usar-editor-de-formato';

function armar(soloLectura = false) {
  const formato = ref<FormatoDeCheque>(formatoDeEjemplo());
  const base = formatoDeEjemplo();
  const editor = usarEditorDeFormato({
    formato,
    capa: () => 'cuenta',
    deAbajo: () => base,
    soloLectura: () => soloLectura,
  });
  return { formato, editor, base };
}

const tecla = (key: string, extra: Partial<Record<'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey', boolean>> = {}) => ({
  key,
  shiftKey: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  ...extra,
});

describe('EditorDeFormato: elegir y mover', () => {
  it('parte del primer campo del papel', () => {
    expect(armar().editor.lugar.clave).toBe('fecha.lugarYFecha');
  });

  it('mueve 0,5 mm con la flecha y anuncia dónde quedó', () => {
    const { formato, editor } = armar();
    editor.elegir('beneficiario');
    editor.ejecutar({ tipo: 'mover', dxMm: 0.5, dyMm: 0 });
    expect(formato.value.beneficiario.xMm).toBe(25.5);
    expect(editor.anuncio).toContain('Beneficiario: 25.5 mm desde la izquierda, 24 mm desde arriba');
  });

  it('Mayús mueve 5 mm (la tecla lo traduce y el editor lo hace)', () => {
    const { formato, editor } = armar();
    editor.elegir('beneficiario');
    const accion = accionDeTecla(tecla('ArrowDown', { shiftKey: true }), { arrastrando: false });
    editor.ejecutar(accion!);
    expect(formato.value.beneficiario.yMm).toBe(29);
  });

  it('en el borde del papel no pasa y el anuncio lo dice', () => {
    const { formato, editor } = armar();
    editor.elegir('beneficiario');
    editor.mover(-100, 0);
    expect(formato.value.beneficiario.xMm).toBe(0);
    editor.mover(-0.5, 0);
    expect(editor.anuncio).toContain('en el límite del papel');
  });

  it('cada repetición se anuncia aunque el texto sea el mismo', () => {
    const { editor } = armar();
    editor.elegir('beneficiario');
    editor.mover(-100, 0);
    editor.mover(-0.5, 0);
    const primero = editor.anuncio;
    editor.mover(-0.5, 0);
    expect(editor.anuncio).not.toBe(primero);
    expect(editor.anuncio.replace('​', '')).toBe(primero.replace('​', ''));
  });

  it('Alt y flecha cambia el ancho', () => {
    const { formato, editor } = armar();
    editor.elegir('beneficiario');
    editor.ejecutar({ tipo: 'ancho', dMm: 0.5 });
    expect(formato.value.beneficiario.anchoMm).toBe(105.5);
    expect(editor.anuncio).toContain('105.5 mm de ancho');
  });

  it('un campo que no se usa no se mueve', () => {
    const { formato, editor } = armar();
    editor.elegir('talonFecha');
    editor.mover(5, 5);
    expect(formato.value.talonFecha).toBeNull();
  });

  it('en solo lectura no cambia nada y no se puede deshacer', () => {
    const { formato, editor } = armar(true);
    editor.elegir('beneficiario');
    editor.mover(5, 5);
    editor.escribirMedida('xMm', 40);
    expect(formato.value.beneficiario.xMm).toBe(25);
    expect(editor.puedeDeshacer).toBe(false);
  });
});

describe('EditorDeFormato: deshacer y rehacer', () => {
  it('Ctrl+Z y Ctrl+Mayús+Z recorren el historial', () => {
    const { formato, editor } = armar();
    editor.elegir('beneficiario');
    editor.mover(5, 0);
    editor.ejecutar(accionDeTecla(tecla('z', { ctrlKey: true }), { arrastrando: false })!);
    expect(formato.value.beneficiario.xMm).toBe(25);
    expect(editor.anuncio).toContain('Se deshizo');
    editor.ejecutar(accionDeTecla(tecla('z', { ctrlKey: true, shiftKey: true }), { arrastrando: false })!);
    expect(formato.value.beneficiario.xMm).toBe(30);
  });

  it('las flechas seguidas sobre el mismo campo son un solo paso', () => {
    const { formato, editor } = armar();
    editor.elegir('beneficiario');
    for (let i = 0; i < 4; i++) editor.mover(0.5, 0);
    editor.deshacer();
    expect(formato.value.beneficiario.xMm).toBe(25);
  });

  it('las teclas que resuelve la vista (foco) no las hace el editor', () => {
    const { editor } = armar();
    expect(editor.ejecutar({ tipo: 'irAlPanel' })).toBe(false);
    expect(editor.ejecutar({ tipo: 'volverAlMarco' })).toBe(false);
  });
});

describe('EditorDeFormato: panel de medidas', () => {
  it('escribir una medida pasa por el historial y no se topa (el campo se marca fuera del papel)', () => {
    const { formato, editor } = armar();
    editor.elegir('beneficiario');
    editor.escribirMedida('xMm', 150);
    expect(formato.value.beneficiario.xMm).toBe(150);
    expect(editor.fueraDelPapel.map((fuera) => fuera.clave)).toContain('beneficiario');
    expect(editor.ladosFuera).toContain('derecha');
    editor.deshacer();
    expect(formato.value.beneficiario.xMm).toBe(25);
  });

  it('«Usar el de la base» quita el ajuste y lo anuncia', () => {
    const { formato, editor } = armar();
    editor.elegir('beneficiario');
    editor.mover(5, 0);
    expect(editor.capas['beneficiario']).toBe('cuenta');
    editor.usarDeAbajo('xMm');
    expect(formato.value.beneficiario.xMm).toBe(25);
    expect(editor.capas['beneficiario']).toBe('base');
    expect(editor.anuncio).toContain('vuelve a la de la base');
  });

  it('empezar a usar un campo opcional y quitarle «Se imprime» se pueden deshacer', () => {
    const { formato, editor } = armar();
    editor.elegir('talonFecha');
    editor.usar(true);
    expect(formato.value.talonFecha).not.toBeNull();
    editor.cambiarPropiedad({ visible: false });
    expect(formato.value.talonFecha?.visible).toBe(false);
    editor.deshacer();
    expect(formato.value.talonFecha?.visible).toBe(true);
  });

  it('el campo movido deja un fantasma donde estaba', () => {
    const { editor } = armar();
    editor.elegir('beneficiario');
    expect(editor.fantasmas).toEqual([]);
    editor.mover(5, 0);
    expect(editor.fantasmas.map((f) => f.clave)).toEqual(['beneficiario']);
  });

  it('avisa los campos que se enciman', () => {
    const { editor } = armar();
    editor.elegir('montoEnNumeros');
    editor.escribirMedida('xMm', 100);
    expect(editor.encimados.length).toBeGreaterThan(0);
  });
});
