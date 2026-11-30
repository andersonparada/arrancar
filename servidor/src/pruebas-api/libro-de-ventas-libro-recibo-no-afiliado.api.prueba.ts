/**
 * En una empresa no afiliada al IVA el recibo es su único comprobante de ingreso (§3.4, V-4): sí entra al libro, a las
 * cifras de la declaración y al ISR mensual (a diferencia de una empresa del régimen general, donde queda fuera).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configurarEmpresa, HOY } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
const PERIODO = HOY.slice(0, 7);
let escenario: EscenarioDeVentas;

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasreciboNA');
  await configurarEmpresa(escenario.cuenta, {
    regimenIva: 'no_afiliado',
    regimenIsr: 'opcional_simplificado',
    agenteDeRetencionIva: 'ninguno',
  });
  const cuerpo = documentoDeVentaDePrueba(escenario, {
    tipo: 'recibo',
    serie: 'R',
    numero: '1',
    lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '10000.00' }],
  });
  const respuesta = await escenario.cuenta.propietario.post(RUTA, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
});

afterAll(() => vi.restoreAllMocks());

describe('el recibo de una empresa no afiliada al IVA', () => {
  it('entra al libro de ingresos', async () => {
    const { cuerpo } = await escenario.cuenta.propietario.get(`/api/libro-de-ventas/libro/${PERIODO}`);

    expect(cuerpo.filas).toHaveLength(1);
    expect(cuerpo.resumen.totales).toMatchObject({ ingresos: '10000.00', total: '10000.00' });
  });

  it('entra a las cifras de la declaración', async () => {
    const { cuerpo } = await escenario.cuenta.propietario.get(
      `/api/libro-de-compras/libro/sat-2237?periodo=${PERIODO}`,
    );
    const cifras = Object.fromEntries(
      cuerpo.ventas[0].cifras.map((c: { clave: string; valor: string }) => [c.clave, c.valor]),
    );

    expect(cifras).toMatchObject({ ingresos: '10000.00' });
  });

  it('entra a la base del ISR mensual', async () => {
    const { cuerpo } = await escenario.cuenta.propietario.get(`/api/libro-de-ventas/isr-mensual/${PERIODO}`);

    expect(cuerpo).toMatchObject({ aplica: true, rentasTotales: '10000.00', rentasDePagoDirecto: '10000.00' });
    expect(cuerpo.impuestoDelPagoDirecto).toBe('500.00');
  });
});
