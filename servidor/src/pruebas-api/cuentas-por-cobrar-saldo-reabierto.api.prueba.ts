/**
 * CXC-3b-R (punto 1 de «revisión de CXC-8 y CXC-8c»): lo que rebaja un saldo reabierto cuenta desde el día en que cabe.
 * El cobro conserva su fecha y se aplica desde entonces; la diferencia perdonada aparte se rechaza.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { documentoDeVentaDePrueba, RUTA_DOCUMENTOS_DE_VENTA } from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
const EMISION = '2026-03-01';
const PAGO = '2026-03-10';
let e: EscenarioDeCobrosApi;
let cargoId: string;

const ok = <T extends { estado: number; cuerpo: any }>(respuesta: T, estado = 200) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

const cobrar = (fecha: string) =>
  e.cobrar({
    ...{ forma: 'deposito', medio: 'transferencia', monto: '1120.00', fecha },
    cuentaBancariaId: e.cuentaBancariaId,
    aplicaciones: [{ cargoId, monto: '1120.00' }],
  });

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'saldoreabierto');
  const factura = documentoDeVentaDePrueba(e.escenario, { serie: 'SR', numero: '1', fechaEmision: EMISION });
  const libro = ok(await e.propietario.post(RUTA_DOCUMENTOS_DE_VENTA, factura), 201).documento.id as string;
  const [cargo] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.documentos where documento_id = $1',
    [libro],
  );
  cargoId = cargo!.id;
  const primero = ok(await cobrar(PAGO), 201);
  ok(await e.propietario.post(`${RUTA}/cobros/${primero.id}/anular`, { motivo: 'Mal registrado' }));
});

describe('un saldo reabierto por un cobro anulado', () => {
  it('rechaza perdonar aparte con fecha anterior al día en que se reabrió', async () => {
    const respuesta = await e.propietario.post(`${RUTA}/ajustes`, {
      ...{ documentoId: cargoId, monto: '0.50', motivo: 'Centavos', fecha: PAGO },
    });
    expect(respuesta.cuerpo.error.codigo).toBe('fecha_de_aplicacion_invalida');
    expect(respuesta.cuerpo.error.mensaje).toContain('se reabrió el');
  });

  it('registra el cobro con su fecha real, lo aplica desde que cabe', async () => {
    const cobro = ok(await cobrar(PAGO), 201);
    expect(cobro.fecha).toBe(PAGO);
    const aplicada = await comoPropietario<{ fecha: string }>(
      'select fecha::text from cuentas_por_cobrar.aplicaciones_de_cobros where cobro_id = $1',
      [cobro.id],
    );
    expect(aplicada).toEqual([{ fecha: HOY }]);
    expect(cobro.avisos).toEqual(expect.arrayContaining([expect.stringContaining('se reabrió el')]));
  });
});
