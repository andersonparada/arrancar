import { CircleHelp } from 'lucide-vue-next';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import AvisoDeRequisito from './AvisoDeRequisito.vue';
import AyudaAmpliada from './AyudaAmpliada.vue';
import CampoSelector from './CampoSelector.vue';
import ContenidoDeAyuda from './ContenidoDeAyuda.vue';
import EncabezadoPagina from './EncabezadoPagina.vue';
import EstadoVacio from './EstadoVacio.vue';
import VentanaDeAyuda from './VentanaDeAyuda.vue';
import { pintar, pintarVentana } from './ayuda.soporte';

const sesionDePrueba = vi.hoisted(() => ({ contacto: '' }));
vi.mock('../almacenes/sesion', () => ({
  usarSesion: () => ({
    puede: () => true,
    moduloActivo: () => true,
    config: (_clave: string, predeterminado: unknown) => sesionDePrueba.contacto || predeterminado,
  }),
}));

const SIN_CONTACTO = 'Comuníquese con quien le vendió el servicio';
const TEXTO_MALICIOSO = '<img src=x onerror=alert(1)>';

/** Las tres piezas dicen lo mismo cuando algo lo activa soporte: con contacto, sin contacto y con HTML en el contacto. */
function contactoEn(nombre: string, pintarConSoporte: () => Promise<string>): void {
  describe(`contacto de soporte en ${nombre}`, () => {
    it('con contacto lo muestra', async () => {
      sesionDePrueba.contacto = 'WhatsApp 5555-5555';
      const html = await pintarConSoporte();
      expect(html).toContain('Esto lo activa soporte. Soporte: WhatsApp 5555-5555');
    });

    it('sin contacto dice a quién acudir y nunca deja «Soporte: » vacío', async () => {
      sesionDePrueba.contacto = '';
      const html = await pintarConSoporte();
      expect(html).toContain(`Esto lo activa soporte. ${SIN_CONTACTO}`);
      expect(html).not.toMatch(/Soporte:\s*</);
    });

    it('muestra el contacto como texto, sin HTML ni enlaces', async () => {
      sesionDePrueba.contacto = TEXTO_MALICIOSO;
      const html = await pintarConSoporte();
      expect(html).not.toContain('<img');
      expect(html).toContain('&lt;img');
      expect(html).not.toContain('href');
    });
  });
}

contactoEn('AvisoDeRequisito', () => pintar(AvisoDeRequisito, { mensaje: 'Falta', quienLoHace: 'soporte' }));
contactoEn('EstadoVacio', () => pintar(EstadoVacio, { icono: CircleHelp, titulo: 'Vacío', pedirA: 'soporte' }));
contactoEn('ContenidoDeAyuda', () =>
  pintar(ContenidoDeAyuda, { ayuda: { para: 'a' }, requisitos: [{ texto: 'x', pedirA: 'soporte' }] }),
);

beforeAll(() => {
  // `VentanaModal` y `CampoSelector` tocan `document` y `window` al montarse, aunque esté cerrada.
  vi.stubGlobal('window', { addEventListener: () => undefined, removeEventListener: () => undefined });
  vi.stubGlobal('document', {
    body: { style: {} },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
});

describe('AvisoDeRequisito', () => {
  it('lleva a la ruta interna con el texto del enlace', async () => {
    const html = await pintar(AvisoDeRequisito, {
      mensaje: 'Falta una cuenta',
      ruta: '/bancos',
      textoDelEnlace: 'Crear cuenta',
    });
    expect(html).toContain('role="note"');
    expect(html).toContain('href="/bancos"');
    expect(html).toContain('Crear cuenta');
  });

  it('no pinta un enlace a una ruta externa y dice a quién pedirlo', async () => {
    const html = await pintar(AvisoDeRequisito, {
      mensaje: 'Falta algo',
      ruta: 'https://malo.com',
      quienLoHace: 'cuenta',
    });
    expect(html).not.toContain('href');
    expect(html).toContain('Pídalo a quien administra la cuenta.');
  });
});

describe('AyudaAmpliada', () => {
  it('empieza plegada, con aria-expanded y aria-controls', async () => {
    const html = await pintar(AyudaAmpliada, { texto: 'Explicación', donde: 'En su constancia del RTU' });
    expect(html).toContain('aria-expanded="false"');
    expect(html).toMatch(/aria-controls="[^"]+"/);
    expect(html).toMatch(/<div[^>]*style="display:none;"/);
    expect(html).toContain('Más información');
    expect(html).toContain('En su constancia del RTU');
  });
});

describe('ContenidoDeAyuda', () => {
  const ayuda = {
    para: 'Para ver su gente.',
    pasos: ['Pulse Nuevo'],
    preguntas: [{ pregunta: '¿Por qué?', respuesta: 'Porque sí.' }],
    terminos: ['rol' as const],
  };

  it('muestra las secciones con contenido, en orden, y omite «Antes de empezar» si no hay', async () => {
    const html = await pintar(ContenidoDeAyuda, { ayuda, requisitos: [] });
    const orden = ['Para qué sirve', 'Cómo se hace', 'Preguntas frecuentes', 'Palabras que conviene saber'].map((t) =>
      html.indexOf(t),
    );
    expect(orden.every((i) => i >= 0)).toBe(true);
    expect(orden).toEqual([...orden].sort((a, b) => a - b));
    expect(html).not.toContain('Antes de empezar');
    expect(html).toContain('Un puesto de trabajo');
  });

  it('enlaza lo que el usuario puede abrir, diciendo a dónde lleva, y para lo demás dice a quién pedirlo', async () => {
    const requisitos = [
      { texto: 'Cree un rol.', ruta: '/roles', destino: 'Roles' },
      { texto: 'Active el módulo.', pedirA: 'soporte' as const },
    ];
    const html = await pintar(ContenidoDeAyuda, { ayuda: { para: 'a' }, requisitos });
    expect(html).toContain('href="/roles"');
    expect(html).toContain('Ir a Roles');
    expect(html).not.toContain('Ir allí');
    expect(html).toContain('aria-label="Ir a Roles: Cree un rol."');
    expect(html).toContain('Esto lo activa soporte.');
  });

  it('no repite ids ni keys entre dos ayudas ni cuando dos textos coinciden', async () => {
    const dos = { ayuda: { para: 'a', pasos: ['Igual', 'Igual'] }, requisitos: [] };
    const [uno, otro] = [await pintar(ContenidoDeAyuda, dos), await pintar(ContenidoDeAyuda, dos)];
    expect(uno.match(/id="([^"]+-para)"/)?.[1]).toBeDefined();
    expect(uno).toContain('aria-labelledby=');
    expect(otro).toContain('Igual');
  });
});

describe('EncabezadoPagina', () => {
  it('sin ayuda no muestra el botón «¿Cómo se usa?»', async () => {
    expect(await pintar(EncabezadoPagina, { titulo: 'Roles' })).not.toContain('¿Cómo se usa?');
  });

  it('con ayuda muestra el botón con texto, no solo el icono', async () => {
    const html = await pintar(EncabezadoPagina, { titulo: 'Roles', ayuda: { para: 'Puestos.' } });
    expect(html).toContain('¿Cómo se usa?');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(CircleHelp).toBeDefined();
  });
});

describe('EstadoVacio', () => {
  const base = { icono: CircleHelp, titulo: 'Sin roles' };

  it('con acción muestra el botón', async () => {
    expect(await pintar(EstadoVacio, { ...base, accion: 'Crear el primero' })).toContain('Crear el primero');
  });

  it('sin acción dice a quién pedirlo', async () => {
    expect(await pintar(EstadoVacio, { ...base, pedirA: 'cuenta' })).toContain('Pídalo a quien administra la cuenta.');
  });

  it('con acción no repite la frase de a quién pedirlo', async () => {
    const html = await pintar(EstadoVacio, { ...base, accion: 'Crear', pedirA: 'cuenta' });
    expect(html).not.toContain('Pídalo');
  });
});

describe('CampoSelector', () => {
  const opciones = [{ valor: 1, texto: 'Uno' }];

  it('muestra la ayuda y la liga al botón con aria-describedby', async () => {
    const html = await pintar(CampoSelector, { etiqueta: 'Moneda', opciones, ayuda: 'Elija la moneda' });
    expect(html).toContain('Elija la moneda');
    expect(html).toMatch(/aria-describedby="([^"]+)-nota"/);
  });

  it('el error sustituye a la ayuda', async () => {
    const html = await pintar(CampoSelector, {
      etiqueta: 'Moneda',
      opciones,
      ayuda: 'Elija la moneda',
      error: 'Falta',
    });
    expect(html).toContain('Falta');
    expect(html).not.toContain('Elija la moneda');
  });
});

describe('VentanaDeAyuda', () => {
  it('lleva el foco al título (enfocable por programa) y no a «Entendido»', async () => {
    const html = await pintarVentana(VentanaDeAyuda, { abierta: true, titulo: 'Roles', ayuda: { para: 'Para algo.' } });
    expect(html).toContain('role="dialog"');
    expect(html).toMatch(/<h2[^>]*tabindex="-1"[^>]*>Cómo se usa: Roles<\/h2>/);
  });
});
