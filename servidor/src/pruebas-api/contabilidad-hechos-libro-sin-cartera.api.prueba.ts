/** Sin Ventas y cobros, la factura del Libro de ventas se asienta sola contra Clientes, con cliente o sin él. */
import { beforeAll, describe, expect, it } from 'vitest';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
const MODULOS = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'contabilidad'];
let e: EscenarioDeVentas;
let cuentas: Record<'clientes' | 'ingresos_por_ventas' | 'iva_debito_fiscal', string>;

beforeAll(async () => {
  e = await prepararEscenarioDeVentas(entorno, 'librosincartera', MODULOS);
  cuentas = await iniciarContabilidadDeVentas(e.cuenta, [
    ['clientes', null],
    ['ingresos_por_ventas', null],
    ['iva_debito_fiscal', null],
  ]);
});

async function lineasDe(cambios: Record<string, unknown>) {
  const liquidacion = [{ clase: 'por_cobrar_sin_cartera', monto: '1120.00' }];
  const cuerpo = documentoDeVentaDePrueba(e, { liquidacion, ...cambios });
  const { estado, cuerpo: registrado } = await e.cuenta.propietario.post(RUTA_DOCUMENTOS_DE_VENTA, cuerpo);
  expect(estado, JSON.stringify(registrado)).toBe(201);
  const origen = `origenModulo=libro-de-ventas.documentos&origenDocumentoId=${registrado.documento.id}`;
  const { cuerpo: pagina } = await e.cuenta.propietario.get(`/api/contabilidad/partidas?${origen}`);
  expect(pagina.elementos).toHaveLength(1);
  const partida = await e.cuenta.propietario.get(`/api/contabilidad/partidas/${pagina.elementos[0].id}`);
  return partida.cuerpo.lineas.map(({ cuentaId, debe, haber, terceroId }: Record<string, string | null>) => [
    cuentaId,
    debe,
    haber,
    terceroId,
  ]);
}

describe('la factura del Libro de ventas sin cartera', () => {
  it('carga Clientes con el cliente como tercero', async () => {
    await expect(lineasDe({})).resolves.toEqual([
      [cuentas.clientes, '1120.00', '0.00', e.terceroId],
      [cuentas.ingresos_por_ventas, '0.00', '1000.00', null],
      [cuentas.iva_debito_fiscal, '0.00', '120.00', null],
    ]);
  });

  it('escrita a mano en pantalla, sin decir cómo se cobró, también carga Clientes', async () => {
    const lineas = await lineasDe({ liquidacion: undefined });

    expect(lineas[0]).toEqual([cuentas.clientes, '1120.00', '0.00', e.terceroId]);
  });

  it('la de consumidor final deja Clientes sin tercero', async () => {
    const lineas = await lineasDe({ clienteId: null });

    expect(lineas[0]).toEqual([cuentas.clientes, '1120.00', '0.00', null]);
  });
});
