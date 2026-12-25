/**
 * VCJ-12 corta: lo de Ventas y cobros y del Libro de ventas que Contabilidad todavía no contabiliza queda a la vista y se
 * resuelve con la partida del contador; los conceptos de ingreso pueden tener cada uno su cuenta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
const MODULOS = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'contabilidad'];
let e: EscenarioDeVentas;

beforeAll(async () => {
  e = await prepararEscenarioDeVentas(entorno, 'hechosdeventas', MODULOS);
  await fijarElInicioDeLaEmpresa(e.cuenta, haceDias(30));
  const inicio = await e.cuenta.propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: haceDias(30), caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
});

describe('un movimiento sin regla', () => {
  it('queda con error a la vista y se marca resuelto con un motivo', async () => {
    const conTarjeta = documentoDeVentaDePrueba(e, {
      liquidacion: [{ clase: 'tarjeta_por_liquidar', monto: '1120.00' }],
    });
    const documento = await e.cuenta.propietario.post(RUTA_DOCUMENTOS_DE_VENTA, conTarjeta);
    expect(documento.estado, JSON.stringify(documento.cuerpo)).toBe(201);
    const pendientes = async () =>
      (await e.cuenta.propietario.get(`${RUTA_DE_HECHOS}?estado=con_error`)).cuerpo.elementos;

    const [hecho] = await pendientes();
    expect(hecho).toMatchObject({
      nombre: 'libro-de-ventas.documento_registrado',
      errorCodigo: 'sin_regla_contable',
    });
    const resuelto = await e.cuenta.propietario.post(`${RUTA_DE_HECHOS}/${hecho.eventoId}/resolver`, {
      motivo: 'Se hizo la partida a mano',
      partida: '12',
    });

    expect(resuelto.estado, JSON.stringify(resuelto.cuerpo)).toBeLessThan(300);
    expect(await pendientes()).toEqual([]);
    const permanente = await comoPropietario(
      "select recurso from core.recursos_de_auditoria_permanente where recurso = 'contabilidad.hechos'",
      [],
    );
    expect(permanente).toHaveLength(1);
  });
});

describe('las cuentas de ingresos', () => {
  it('se pueden enlazar por concepto de ingreso', async () => {
    const llaves = await e.cuenta.propietario.get('/api/contabilidad/enlaces/llaves/ingresos_por_ventas');

    expect(llaves.estado, JSON.stringify(llaves.cuerpo)).toBe(200);
    expect(JSON.stringify(llaves.cuerpo)).toContain(e.conceptoId);
  });
});
