import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiAnimales } from '../../servicios/animales.api';
import { proponerCategoriaDeLaMadre } from './categoria-de-la-madre';

describe('pasar a la madre de categoría', () => {
  it('pregunta con el arete, la categoría de hoy, la nueva y la fecha escrita como se lee', async () => {
    setActivePinia(createPinia());
    vi.spyOn(usarSesion(), 'puede').mockReturnValue(true);
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);
    const madre = { arete: 'SA-002', categoria: 'novilla', proposito: 'cria' };
    vi.spyOn(apiAnimales, 'obtener').mockResolvedValue(madre as never);
    const reclasificar = vi.spyOn(apiAnimales, 'reclasificar');

    await proponerCategoriaDeLaMadre('c1', '2027-02-02', 'vaca');

    const pregunta = confirmar.mock.calls[0]![0];
    expect(pregunta.mensaje).toContain('SA-002 ya parió. ¿Pasarla de Novilla a Vaca?');
    expect(pregunta.mensaje).toContain('desde el 02/02/2027');
    expect([pregunta.textoConfirmar, pregunta.textoCancelar]).toEqual(['Sí, pasarla a Vaca', 'Dejarla como Novilla']);
    expect(reclasificar).not.toHaveBeenCalled();
  });
});
