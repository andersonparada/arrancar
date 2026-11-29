/**
 * El libro de ventas no cuenta los recibos (no van en los reportes de la SAT) ni los otros impuestos que se cobran de
 * paso (INGUAT, timbre, IDP) como ingreso: ni en el libro, ni en las cifras de la declaración ni en el ISR mensual.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
const PERIODO = HOY.slice(0, 7);
let escenario: EscenarioDeVentas;

const registrar = async (cambios: Record<string, unknown>) => {
  const respuesta = await escenario.cuenta.propietario.post(RUTA, documentoDeVentaDePrueba(escenario, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
};

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasrecibos');
  await registrar({
    serie: 'H',
    numero: '1',
    lineas: [{ conceptoDeIngresoId: escenario.servicioId, total: '1220.00', otrosImpuestos: '100.00' }],
  });
  await registrar({
    tipo: 'recibo',
    serie: 'R',
    numero: '1',
    lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '5000.00' }],
  });
});

describe('recibos y otros impuestos fuera de los ingresos', () => {
  it('el libro deja el recibo fuera y los otros impuestos solo en el total', async () => {
    const { cuerpo } = await escenario.cuenta.propietario.get(`/api/libro-de-ventas/libro/${PERIODO}`);

    expect(cuerpo.filas).toHaveLength(1);
    expect(cuerpo.resumen.totales).toMatchObject({
      exentoYNoAfecto: '0.00',
      ventasLocales: '1000.00',
      ingresos: '1000.00',
      total: '1220.00',
    });
  });

  it('las cifras de la declaración usan la misma base', async () => {
    const { cuerpo } = await escenario.cuenta.propietario.get(
      `/api/libro-de-compras/libro/sat-2237?periodo=${PERIODO}`,
    );
    const cifras = Object.fromEntries(
      cuerpo.ventas[0].cifras.map((c: { clave: string; valor: string }) => [c.clave, c.valor]),
    );

    expect(cifras).toMatchObject({ ingresos: '1000.00', cantidad_de_operaciones: '1' });
  });
});
