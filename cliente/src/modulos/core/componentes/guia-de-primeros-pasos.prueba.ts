import { describe, expect, it } from 'vitest';
import type { GrupoDeLaGuia, PasoVisible } from '../ayuda/juntar-pasos';
import GuiaDePrimerosPasos from './GuiaDePrimerosPasos.vue';
import { pintar } from './ayuda.soporte';

const paso = (clave: string, estado: PasoVisible['estado'], extra: Partial<PasoVisible> = {}): PasoVisible => ({
  clave,
  titulo: `Paso ${clave}`,
  porQue: `Porque ${clave}`,
  tipo: 'si-aplica',
  estado,
  ruta: '/roles',
  destino: 'Roles',
  opcional: false,
  ...extra,
});

const grupo = (pasos: PasoVisible[], extra: Partial<GrupoDeLaGuia> = {}): GrupoDeLaGuia => ({
  clave: 'configurar-empresa',
  titulo: 'Configurar la empresa',
  pasos,
  listos: 1,
  total: 3,
  lista: false,
  ...extra,
});

describe('GuiaDePrimerosPasos', () => {
  it('muestra el avance, el botón de ocultar y cada paso con su estado para lector de pantalla', async () => {
    const html = await pintar(GuiaDePrimerosPasos, {
      grupos: [grupo([paso('a', 'hecho'), paso('b', 'pendiente'), paso('c', 'desconocido', { ruta: undefined })])],
      nuevos: [],
    });
    expect(html).toContain('Ponga en marcha su empresa');
    expect(html).toContain('1 de 3 listos');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('>Ocultar<');
    expect(html).toContain('Listo: </span>Paso a');
    expect(html).toContain('Pendiente: </span>Paso b');
    expect(html).toContain('No se pudo comprobar: </span>Paso c');
  });

  it('un paso pendiente lleva «¿Por qué?», el enlace a su pantalla y, si aplica, «No lo necesito»', async () => {
    const html = await pintar(GuiaDePrimerosPasos, { grupos: [grupo([paso('b', 'pendiente')])], nuevos: [] });
    expect(html).toContain('¿Por qué?');
    expect(html).toContain('Porque b');
    expect(html).toContain('href="/roles"');
    expect(html).toContain('Ir a Roles →');
    expect(html).toContain('No lo necesito');
  });

  it('un paso automático no ofrece «No lo necesito»', async () => {
    const html = await pintar(GuiaDePrimerosPasos, {
      grupos: [grupo([paso('b', 'pendiente', { tipo: 'automatico' })])],
      nuevos: [],
    });
    expect(html).not.toContain('No lo necesito');
  });

  it('un paso omitido se ve tachado, sin enlace, y se puede volver a mostrar', async () => {
    const html = await pintar(GuiaDePrimerosPasos, { grupos: [grupo([paso('b', 'omitido')])], nuevos: [] });
    expect(html).toContain('line-through');
    expect(html).toContain('Volver a mostrar');
    expect(html).not.toContain('href="/roles"');
  });

  it('un grupo listo se pliega a una línea con «Ver la guía»', async () => {
    const html = await pintar(GuiaDePrimerosPasos, {
      grupos: [grupo([paso('a', 'hecho')], { lista: true, listos: 1, total: 1 })],
      nuevos: [],
    });
    expect(html).toContain('su empresa está lista');
    expect(html).toContain('Ver la guía');
    expect(html).not.toContain('Paso a');
  });

  it('un grupo nuevo se anuncia en una línea con «Ver»', async () => {
    const html = await pintar(GuiaDePrimerosPasos, { grupos: [], nuevos: ['Saldos iniciales'] });
    expect(html).toContain('Hay pasos nuevos: Saldos iniciales.');
    expect(html).toContain('>Ver<');
  });

  it('un paso informativo muestra su texto y el contacto como texto, sin HTML', async () => {
    const html = await pintar(GuiaDePrimerosPasos, {
      grupos: [
        grupo([
          paso('m', 'informativo', {
            tipo: 'informativo',
            ruta: undefined,
            detalle: 'Esto lo activa soporte. Soporte: <img src=x onerror=alert(1)>',
          }),
        ]),
      ],
      nuevos: [],
    });
    expect(html).toContain('Esto lo activa soporte');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});
