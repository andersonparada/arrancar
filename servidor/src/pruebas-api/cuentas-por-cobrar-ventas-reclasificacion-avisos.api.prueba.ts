/**
 * VCJ-4j: lo que responde anular una venta con salida especial, según el régimen de IVA. Ningún aviso cita la ley y
 * la instrucción de facturar sale una sola vez.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  anular,
  articuloALaVenta,
  darPermiso,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarRegimenDeIva } from './soporte/escenario-de-ajustes.js';

const CITA_DE_LA_LEY = /art\.|Ley del|Decreto/;
const LO_PROPIO = /donaciones entre familiares|La muestra se entrega/;

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Avisos');
  await darPermiso(e, e.encargadoId, 'inventarios.salidas-especiales.crear');
});

async function anulada(causaConcreta: string) {
  const { productoId } = await articuloALaVenta(e, 10);
  const venta = await vender(e, [productoId], { motivoDeControl: 'pendiente_de_fel' });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const mercaderia = { volvio: false, causa: 'salida_especial', causaConcreta, soporte: 'Acta 1' };
  const respuesta = await anular(e, venta.cuerpo, { mercaderia });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

describe('los avisos de una venta anulada con salida especial', () => {
  it.each([
    ['retiro_del_dueno', []],
    ['donacion', [/donaciones entre familiares pueden estar exentas/]],
    ['muestra', [/La muestra se entrega gratis/]],
  ] as const)('«%s» en régimen general: la marca, una sola instrucción y sin citar la ley', async (causa, propios) => {
    await fijarRegimenDeIva(e, 'general');

    const cuerpo = await anulada(causa);

    const [documento] = cuerpo.documentosDeInventario;
    expect(documento).toMatchObject({ clase: 'salida_especial', requiereFactura: true });
    expect(cuerpo.avisos.filter((aviso: string) => aviso.startsWith('Requiere factura'))).toEqual([
      `Requiere factura, con base no menor que su costo. Emítala y anote su número en la salida especial ${documento.numero} de Inventarios.`,
    ]);
    expect(cuerpo.avisos.filter((aviso: string) => LO_PROPIO.test(aviso))).toEqual(
      propios.map((propio) => expect.stringMatching(propio)),
    );
    expect(cuerpo.avisos.join(' ')).not.toMatch(CITA_DE_LA_LEY);
  });

  it.each(['retiro_del_dueno', 'donacion', 'muestra'])(
    '«%s» sin débito fiscal: sin marca, sin instrucción y sin aviso propio',
    async (causa) => {
      await fijarRegimenDeIva(e, 'pequeno_contribuyente');

      const cuerpo = await anulada(causa);

      expect(cuerpo.documentosDeInventario).toMatchObject([{ requiereFactura: false }]);
      expect(cuerpo.avisos.join(' ')).not.toContain('Requiere factura');
      expect(cuerpo.avisos.filter((aviso: string) => LO_PROPIO.test(aviso))).toEqual([]);
      expect(cuerpo.avisos.join(' ')).not.toMatch(CITA_DE_LA_LEY);
    },
  );
});
