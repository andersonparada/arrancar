import { describe, expect, it } from 'vitest';
import { filtrosVacios } from './filtros-de-partidas';
import { crearPaginas } from './paginas-de-partidas';
import type { PartidaEnLista } from '../servicios/partidas.api';

const partida = (id: string) => ({ id }) as PartidaEnLista;

function diferida() {
  let resolver!: (valor: { elementos: PartidaEnLista[]; total: number }) => void;
  const promesa = new Promise<{ elementos: PartidaEnLista[]; total: number }>((r) => (resolver = r));
  return { promesa, resolver };
}

describe('páginas de partidas', () => {
  it('descarta la página vieja que llega después de cambiar el filtro', async () => {
    const pagina2 = diferida();
    const filtrada = diferida();
    const respuestas = [pagina2.promesa, filtrada.promesa];
    const paginas = crearPaginas(
      () => respuestas.shift()!,
      () => undefined,
    );
    const verMas = paginas.traer(filtrosVacios(), 2);
    const conFiltro = paginas.traer({ ...filtrosVacios(), estado: 'borrador' }, 1);
    filtrada.resolver({ elementos: [partida('b')], total: 1 });
    await conFiltro;
    pagina2.resolver({ elementos: [partida('x')], total: 90 });
    await verMas;
    expect(paginas.partidas.value.map((p) => p.id)).toEqual(['b']);
    expect(paginas.total.value).toBe(1);
    expect(paginas.cargando.value).toBe(false);
  });

  it('agrega la página siguiente a lo que ya se ve', async () => {
    const paginas = crearPaginas(
      async (consulta) => ({ elementos: [partida(String(consulta.pagina))], total: 2 }),
      () => undefined,
    );
    await paginas.traer(filtrosVacios(), 1);
    await paginas.traer(filtrosVacios(), 2);
    expect(paginas.partidas.value.map((p) => p.id)).toEqual(['1', '2']);
  });
});
