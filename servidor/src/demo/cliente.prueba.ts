import { describe, expect, it } from 'vitest';
import { ClienteDeDemo, FalloDeDemo, type AplicacionDeDemo } from './cliente.js';
import { enPaso } from './paso.js';

const respuesta = (statusCode: number, cuerpo: unknown, headers = {}) => ({
  statusCode,
  body: JSON.stringify(cuerpo),
  headers,
  cookies: [],
});

/** Una aplicación que contesta, en orden, lo que se le indique. */
function aplicacion(...respuestas: ReturnType<typeof respuesta>[]): AplicacionDeDemo {
  return { inject: async () => respuestas.shift()! } as unknown as AplicacionDeDemo;
}

describe('el cliente de la demo', () => {
  it('ante un 429 espera lo que pide la respuesta y reintenta', async () => {
    const esperas: number[] = [];
    const app = aplicacion(respuesta(429, {}, { 'retry-after': '7' }), respuesta(429, {}), respuesta(200, { ok: 1 }));
    const cliente = new ClienteDeDemo(app, async (ms) => void esperas.push(ms));
    await expect(cliente.get('/api/x')).resolves.toEqual({ ok: 1 });
    expect(esperas).toEqual([7000, 60_000]);
  });

  it('con cualquier otro error se detiene y dice empresa, paso, ruta y mensaje, sin lo enviado', async () => {
    const error = { codigo: 'validacion', mensaje: 'Revise.', detalles: [{ campo: 'nit', mensaje: 'Inválido.' }] };
    const cliente = new ClienteDeDemo(aplicacion(respuesta(400, { error })));
    const envio = enPaso('Finca', 'empresas', () => cliente.post('/api/empresas', { contrasena: 'secreta' }));
    await expect(envio).rejects.toThrow(
      new FalloDeDemo('Finca, empresas: POST /api/empresas respondió 400. validacion · Revise. · nit: Inválido.'),
    );
  });
});

describe('la subida de un libro de Excel', () => {
  it('lo manda como el formulario de la pantalla', async () => {
    const pedidos: { headers: Record<string, string>; payload: Buffer }[] = [];
    const app = {
      inject: async (pedido: (typeof pedidos)[number]) => (pedidos.push(pedido), respuesta(200, { guardado: true })),
    } as unknown as AplicacionDeDemo;
    await new ClienteDeDemo(app).subir('/api/x/importar', Buffer.from('contenido'), 'libro.xlsx');
    const [{ headers, payload }] = pedidos as [(typeof pedidos)[number]];
    expect(headers['content-type']).toMatch(/^multipart\/form-data; boundary=/);
    expect(payload.toString()).toContain('filename="libro.xlsx"');
    expect(payload.toString()).toContain('contenido');
  });
});
