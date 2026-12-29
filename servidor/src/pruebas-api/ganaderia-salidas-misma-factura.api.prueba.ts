import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  conFactura,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';

/** Una «Venta con factura» también está en el Libro de ventas: su factura no respalda dos ventas de ganado. */
const VENTAS = '/api/ganaderia/ventas';
const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let finca: string;
let contador = 0;

const ventaDeGanado = async (): Promise<string> => {
  const animal = await e.cuenta.propietario.post('/api/ganaderia/animales', {
    ...{ arete: `MF${++contador}`, especie: 'bovino', sexo: 'hembra', proposito: 'cria', categoria: 'vaca' },
    ...{ fechaDeNacimiento: '2025-03-01', fechaDeAlta: '2026-02-01', localidadId: finca, fierroAjeno: 'Fierro X' },
  });
  expect(animal.estado, JSON.stringify(animal.cuerpo)).toBe(201);
  const hecha = await e.cuenta.propietario.post(VENTAS, {
    ...{ fecha: '2026-03-01', animalIds: [animal.cuerpo.animal.id], cliente: 'Coyote Pérez' },
  });
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
  return hecha.cuerpo.venta.id as string;
};

/** Una venta con factura, con los dos caminos para ligarla: su número y fecha, o su autorización. */
const ventaConFactura = async () => {
  const solicitud = conFactura(e);
  const creada = await e.vendedor.post(REGISTRAR_CON_FACTURA, solicitud);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const { id, numero, fecha } = creada.cuerpo as { id: string; numero: number; fecha: string };
  return {
    id,
    autorizacion: solicitud.autorizacion,
    porCartera: { modulo: 'cuentas-por-cobrar', referencia: String(numero), fecha },
    porLibro: { modulo: 'libro-de-ventas', referencia: solicitud.autorizacion },
  };
};

const ligar = (ganado: string, liga: Record<string, unknown>) =>
  e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, liga);

const ofrecidos = async (ganado: string, modulo: string): Promise<string[]> => {
  const respuesta = await e.cuenta.propietario.get(`${VENTAS}/${ganado}/documentos-para-ligar?modulo=${modulo}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return (respuesta.cuerpo.documentos as { referencia: string }[]).map((documento) => documento.referencia);
};

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ganmismafactura', ['parcelas', 'ganaderia']);
  finca = await crearLocalidadDePrueba(e.cuenta.propietario, 'MF-1');
});

describe('la misma factura desde Ventas y cobros y desde el Libro de ventas', () => {
  it('ligada como venta de la cartera, el libro no la ofrece ni la deja ligar a otra', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaConFactura();
    expect(await ofrecidos(b, 'libro-de-ventas')).toContain(venta.autorizacion);
    expect((await ligar(a, venta.porCartera)).estado).toBe(200);

    const lista = await ofrecidos(b, 'libro-de-ventas');
    const repetida = await ligar(b, venta.porLibro);

    expect(lista).not.toContain(venta.autorizacion);
    expect(repetida.cuerpo.error?.codigo, JSON.stringify(repetida.cuerpo)).toBe('documento_de_venta_ya_ligado');
    expect((await ligar(a, venta.porLibro)).estado).toBe(200);
  });

  it('ligada como factura del libro, la cartera no ofrece su venta ni la deja ligar a otra', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaConFactura();
    expect((await ligar(a, venta.porLibro)).estado).toBe(200);

    const lista = await ofrecidos(b, 'cuentas-por-cobrar');
    const repetida = await ligar(b, venta.porCartera);

    expect(lista).not.toContain(venta.id);
    expect(repetida.cuerpo.error?.codigo, JSON.stringify(repetida.cuerpo)).toBe('documento_de_venta_ya_ligado');
  });

  it('dos ligas a la vez por caminos distintos: solo entra una', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaConFactura();

    const respuestas = await Promise.all([ligar(a, venta.porCartera), ligar(b, venta.porLibro)]);

    const rechazada = respuestas.find((respuesta) => respuesta.estado !== 200);
    expect(respuestas.filter((respuesta) => respuesta.estado === 200)).toHaveLength(1);
    expect(['documento_de_venta_ya_ligado', 'duplicado']).toContain(rechazada?.cuerpo.error.codigo);
  });
});
