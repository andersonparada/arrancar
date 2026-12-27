import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '../almacenes/avisos';
import { marcarSaliendo } from '../utilidades/ventana-saliente';
import { crearErrores, sinErrorDe } from './usar-formulario';

const enfocar = vi.fn();
const desplazar = vi.fn();

/** Un campo marcado como inválido, a la vista. */
const campo = () => ({
  textContent: '',
  matches: () => true,
  getClientRects: () => ({ length: 1 }),
  closest: () => null,
  scrollIntoView: desplazar,
  focus: enfocar,
});

function pantalla(texto: string) {
  const marcados = [campo()];
  const body = { innerText: texto, querySelectorAll: () => marcados };
  vi.stubGlobal('document', { body, querySelectorAll: () => [] });
  vi.stubGlobal('window', {});
}

const mensajes = () => usarAvisos().avisos.map((aviso) => aviso.mensaje);

beforeEach(() => {
  setActivePinia(createPinia());
  vi.useFakeTimers();
  enfocar.mockClear();
  desplazar.mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('al no poder guardar', () => {
  it('lleva al primer campo con error, lo enfoca y avisa', () => {
    pantalla('Escriba la fecha.');
    crearErrores().value = { fecha: 'Escriba la fecha.' };
    vi.advanceTimersByTime(0);
    expect(desplazar).toHaveBeenCalledOnce();
    expect(enfocar).toHaveBeenCalledOnce();
    expect(mensajes()).toEqual(['Revise los campos marcados.']);
  });

  it('abre la sección plegada con botón que esconde el campo antes de ir a él', () => {
    let abierta = false;
    const boton = { click: vi.fn(() => (abierta = true)) };
    const marcado = {
      ...campo(),
      parentElement: { id: 'detalle', parentElement: null },
      getClientRects: () => ({ length: abierta ? 1 : 0 }),
    };
    const body = {
      innerText: '',
      querySelectorAll: () => [marcado],
      querySelector: (selector: string) => (selector.includes('"detalle"') && !abierta ? boton : null),
    };
    vi.stubGlobal('document', { body, querySelectorAll: () => [] });
    vi.stubGlobal('window', {});
    crearErrores().value = { fecha: 'Escriba la fecha.' };
    vi.runAllTimers();
    expect(boton.click).toHaveBeenCalledOnce();
    expect(enfocar).toHaveBeenCalledOnce();
  });

  it('toca una sola vez el botón de una sección con dos campos marcados', () => {
    let abierta = false;
    let dibujada = false;
    // Como en Vue: el clic alterna al momento, pero `aria-expanded` cambia en el siguiente dibujo.
    const boton = {
      click: vi.fn(() => {
        abierta = !abierta;
        setTimeout(() => (dibujada = abierta), 0);
      }),
    };
    const marcado = () => ({
      ...campo(),
      parentElement: { id: 'detalle', parentElement: null },
      getClientRects: () => ({ length: dibujada ? 1 : 0 }),
    });
    const marcados = [marcado(), marcado()];
    const body = {
      innerText: '',
      querySelectorAll: () => marcados,
      querySelector: () => (dibujada ? null : boton),
    };
    vi.stubGlobal('document', { body, querySelectorAll: () => [] });
    vi.stubGlobal('window', {});
    crearErrores().value = { fecha: 'Escriba la fecha.', monto: 'Escriba el monto.' };
    vi.runAllTimers();
    expect(boton.click).toHaveBeenCalledOnce();
    expect(enfocar).toHaveBeenCalledOnce();
  });

  it('dice en el aviso el error de un campo que no se ve', () => {
    pantalla('');
    crearErrores().value = { bodegaId: 'Falta la bodega.' };
    vi.advanceTimersByTime(0);
    expect(mensajes()).toEqual(['Falta la bodega.']);
  });

  it('no busca en la confirmación que se está cerrando, sino en la página', () => {
    pantalla('Escriba la fecha.');
    const marcas = new Set<string>();
    const confirmacion = {
      setAttribute: (nombre: string) => marcas.add(nombre),
      closest: () => (marcas.has('data-saliendo') ? confirmacion : null),
      querySelectorAll: () => [],
    };
    vi.stubGlobal('document', { body: document.body, querySelectorAll: () => [confirmacion] });
    marcarSaliendo(confirmacion as unknown as Element);
    crearErrores().value = { fecha: 'Escriba la fecha.' };
    vi.advanceTimersByTime(0);
    expect(desplazar).toHaveBeenCalledOnce();
    expect(enfocar).toHaveBeenCalledOnce();
  });

  it('un mensaje vacío no es un error: no mueve la pantalla ni avisa', () => {
    pantalla('');
    crearErrores().value = { fotoArchivoId: '' };
    vi.advanceTimersByTime(0);
    expect(desplazar).not.toHaveBeenCalled();
    expect(mensajes()).toEqual([]);
  });

  it('quitar el error de un campo ya corregido no mueve la pantalla', () => {
    pantalla('');
    const errores = crearErrores();
    errores.value = { fecha: 'A.', monto: 'B.' };
    vi.advanceTimersByTime(0);
    desplazar.mockClear();
    errores.value = sinErrorDe(errores.value, 'fecha');
    vi.advanceTimersByTime(0);
    expect(desplazar).not.toHaveBeenCalled();
  });
});
