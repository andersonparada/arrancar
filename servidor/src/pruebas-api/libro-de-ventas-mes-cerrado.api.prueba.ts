/** QA-21: la factura de un mes ya cerrado en Contabilidad no se impide; se avisa antes y la ficha lo sigue diciendo. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;
const propietario = () => escenario.cuenta.propietario;

const tiposDe = async (fecha: string) =>
  (await propietario().get(`/api/libro-de-ventas/documentos/tipos-de-factura?fecha=${fecha}`)).cuerpo;

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'lvmescerrado', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'contabilidad',
  ]);
  const carga = await propietario().put(`/api/empresas/${escenario.cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: '2026-01-01',
  });
  expect(carga.estado, JSON.stringify(carga.cuerpo)).toBe(200);
  const inicio = await propietario().put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const cierre = await cerrarMes(propietario(), 1);
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
});

describe('vender con la fecha de un mes cerrado', () => {
  it('avisa antes de registrar, deja registrar y la ficha dice dónde quedó la partida', async () => {
    const antes = await tiposDe('2026-01-20');
    const creado = await propietario().post(
      RUTA_DOCUMENTOS_DE_VENTA,
      documentoDeVentaDePrueba(escenario, { fechaEmision: '2026-01-20' }),
    );
    const ficha = await propietario().get(`${RUTA_DOCUMENTOS_DE_VENTA}/${creado.cuerpo.documento?.id}`);

    expect(antes.avisoDeMesCerrado).toContain('Enero de 2026 ya está cerrado en Contabilidad.');
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(ficha.cuerpo.partidaEn).toBe('2026-02-01');
  });

  it('con el mes abierto no dice nada', async () => {
    expect((await tiposDe('2026-02-10')).avisoDeMesCerrado).toBeUndefined();
  });
});
