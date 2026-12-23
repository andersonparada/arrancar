/**
 * Venta parcial de un bien de control sin contabilidad completa: el costo documentado se reparte con la división,
 * así que el costo fiscal de lo vendido es su parte (y no cero) y el del resto es lo que queda.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { venta } from './soporte/escenario-de-bajas-de-activos.js';
import { configurarEmpresa, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const BAJAS = '/api/activos-fijos/bajas';
const ACTIVOS = '/api/activos-fijos/activos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

async function sillasDeControl(fueraDelLibro = false): Promise<string> {
  const herramientasId = await claseDe(cuenta, 'Herramientas');
  const creado = await cuenta.propietario.post(
    ACTIVOS,
    datosDeActivo(herramientasId, {
      tipoDeRegistro: 'bien_de_control',
      cantidad: 30,
      fechaDeAdquisicion: '2026-09-01',
    }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const costo = await cuenta.propietario.post(`${ACTIVOS}/${creado.cuerpo.id}/costos`, {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: '2026-09-05',
    monto: '9000.00',
    documentoDeSoporte: 'Factura 77',
    ...(fueraDelLibro ? { aplicaAlLibroFiscal: false, motivoFueraDelLibroFiscal: 'Gasto no deducible' } : {}),
  });
  expect(costo.estado, JSON.stringify(costo.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

beforeAll(async () => {
  instalarDestinoFalso();
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Venta parcial de control',
    usuario: 'propietarioventaparcialcontrol',
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos'],
  });
  await configurarEmpresa(cuenta, {
    tipoDePersona: 'individual',
    regimenIva: 'general',
    regimenIsr: 'opcional_simplificado',
    agenteDeRetencionIva: 'ninguno',
    esAgenteDeRetencionIsr: false,
  });
});

afterAll(() => vi.restoreAllMocks());

describe('vender una parte de un bien de control sin contabilidad completa', () => {
  it('lo vendido lleva su parte documentada y el resto, lo que queda', async () => {
    const id = await sillasDeControl();

    const parcial = await cuenta.propietario.post(BAJAS, venta(id, { cantidad: 5 }));
    const resto = await cuenta.propietario.post(BAJAS, venta(id, { cantidad: 25 }));

    expect(parcial.estado, JSON.stringify(parcial.cuerpo)).toBe(201);
    expect(parcial.cuerpo).toMatchObject({ costoFiscal: '1500.00', origenDelCostoFiscal: 'documentado' });
    expect(resto.estado, JSON.stringify(resto.cuerpo)).toBe(201);
    expect(resto.cuerpo).toMatchObject({ costoFiscal: '7500.00', origenDelCostoFiscal: 'documentado' });
  });

  it('un costo documentado fuera del libro fiscal también se reparte con su respaldo', async () => {
    const id = await sillasDeControl(true);

    const parcial = await cuenta.propietario.post(BAJAS, venta(id, { cantidad: 5 }));
    const resto = await cuenta.propietario.post(BAJAS, venta(id, { cantidad: 25 }));

    expect(parcial.estado, JSON.stringify(parcial.cuerpo)).toBe(201);
    expect(parcial.cuerpo).toMatchObject({ costoFiscal: '1500.00', origenDelCostoFiscal: 'documentado' });
    expect(resto.estado, JSON.stringify(resto.cuerpo)).toBe(201);
    expect(resto.cuerpo).toMatchObject({ costoFiscal: '7500.00', origenDelCostoFiscal: 'documentado' });
  });
});
