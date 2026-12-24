import { describe, expect, it, vi } from 'vitest';
import { CAPA_DE_LA_LISTA, atajarEscape, estiloDelPanel } from './panel-flotante';

const campo = (top: number) => ({ top, bottom: top + 40, left: 10, width: 200 });

describe('estiloDelPanel', () => {
  it('va debajo del campo cuando cabe', () => {
    expect(estiloDelPanel(campo(100), 800)).toMatchObject({ top: '144px', maxHeight: '288px' });
  });

  it('al fondo de la pantalla se abre hacia arriba y no se sale', () => {
    const estilo = estiloDelPanel(campo(700), 768);
    expect(estilo).toMatchObject({ bottom: '72px', maxHeight: '288px' });
    expect(estilo.top).toBeUndefined();
  });

  it('en una pantalla baja se recorta a lo que se ve', () => {
    expect(estiloDelPanel(campo(60), 260)).toMatchObject({ top: '104px', maxHeight: '148px' });
  });
});

describe('la lista y las ventanas', () => {
  it('queda por encima de la ventana apilada más alta', () => {
    expect(CAPA_DE_LA_LISTA).toBeGreaterThan(70);
  });

  it('Escape cierra la lista y no llega a la ventana', () => {
    const evento = { key: 'Escape', preventDefault: vi.fn(), stopPropagation: vi.fn() };
    const cerrar = vi.fn();
    expect(atajarEscape(evento, cerrar)).toBe(true);
    expect(cerrar).toHaveBeenCalledOnce();
    expect(evento.stopPropagation).toHaveBeenCalledOnce();
  });

  it('otra tecla sigue su camino', () => {
    const evento = { key: 'Enter', preventDefault: vi.fn(), stopPropagation: vi.fn() };
    expect(atajarEscape(evento, vi.fn())).toBe(false);
    expect(evento.stopPropagation).not.toHaveBeenCalled();
  });
});
