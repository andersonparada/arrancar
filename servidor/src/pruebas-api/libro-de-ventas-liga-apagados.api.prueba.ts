/** VCJ-9: la liga con Contabilidad, Ventas y cobros o el Libro de ventas apagados. */
import { beforeAll, describe, expect, it } from 'vitest';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import {
  conFactura,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';
import {
  anularFactura,
  conceptoDelMaiz,
  facturaDeUnQuintal,
  regularizacionesDe,
  unQuintal,
} from './ventas-ligadas.soporte.js';
import { autorizarVenta, P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let conceptoId: string;
/** Una venta ligada antes de apagar nada. */
let ligada: { ventaId: string; documentoId: string };

const modulo = (clave: string) => `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/${clave}`;

async function conElModuloApagado(clave: string, hacer: () => Promise<void>): Promise<void> {
  expect((await entorno.soporte.delete(modulo(clave))).estado).toBeLessThan(300);
  try {
    await hacer();
  } finally {
    expect((await entorno.soporte.put(modulo(clave))).estado).toBeLessThan(300);
  }
}

async function ligarUna() {
  const venta = await unQuintal(e);
  const pedido = facturaDeUnQuintal(e, conceptoId, { ventasAnotadas: [venta.id] });
  const respuesta = await e.dueno.post(LIBRO, pedido);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { ventaId: venta.id as string, documentoId: respuesta.cuerpo.documento.id as string };
}

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ligaapagados');
  conceptoId = await conceptoDelMaiz(e);
  ligada = await ligarUna();
});

describe('sin Contabilidad', () => {
  it('se liga, se anula y se vuelve a ligar, sin ninguna partida', async () => {
    const una = await ligarUna();

    const anulada = await anularFactura(e, una.documentoId);
    const otra = await e.dueno.post(LIBRO, facturaDeUnQuintal(e, conceptoId, { ventasAnotadas: [una.ventaId] }));
    const partidas = await consultar<{ total: string }>(
      'select count(*)::text as total from contabilidad.partidas where empresa_id = $1',
      [e.cuenta.empresaId],
    );

    expect([anulada.estado, otra.estado], JSON.stringify(otra.cuerpo)).toEqual([200, 201]);
    expect(await regularizacionesDe(una.ventaId)).toEqual([{ vigente: false }, { vigente: true }]);
    expect(partidas).toEqual([{ total: '0' }]);
  });
});

describe('sin Ventas y cobros', () => {
  it('el libro no pregunta ni liga, y la factura ligada no se anula sin él', async () => {
    const venta = await unQuintal(e);

    await conElModuloApagado('cuentas-por-cobrar', async () => {
      const lista = await e.dueno.get(`${LIBRO}/ventas-por-ligar?fecha=${HOY}`);
      const pedido = facturaDeUnQuintal(e, conceptoId, { ventasAnotadas: [venta.id] });
      const conSi = await e.dueno.post(LIBRO, pedido);
      const sinPreguntar = await e.dueno.post(LIBRO, facturaDeUnQuintal(e, conceptoId));
      const anular = await anularFactura(e, ligada.documentoId);

      expect([lista.estado, lista.cuerpo.ventas], JSON.stringify(lista.cuerpo)).toEqual([200, []]);
      expect([conSi.estado, conSi.cuerpo.error?.codigo], JSON.stringify(conSi.cuerpo)).toEqual([
        422,
        'modulo_no_disponible',
      ]);
      expect(sinPreguntar.estado, JSON.stringify(sinPreguntar.cuerpo)).toBe(201);
      expect(anular.cuerpo.error.mensaje, JSON.stringify(anular.cuerpo)).toContain('Active Ventas y cobros');
    });

    expect(await regularizacionesDe(venta.id)).toEqual([]);
    expect(await regularizacionesDe(ligada.ventaId)).toEqual([{ vigente: true }]);
  });
});

describe('sin Libro de ventas', () => {
  it('no se ofrece facturar lo anotado, se sigue vendiendo y la venta ligada sigue protegida', async () => {
    await conElModuloApagado('libro-de-ventas', async () => {
      const venta = await unQuintal(e);
      const porLigar = await e.dueno.get(`/api/${P}/ventas/por-ligar?fecha=${HOY}`);
      const conSuFactura = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, { total: '112.00' }));
      const autorizacionId = await autorizarVenta(e, {
        ...{ accion: 'anular_venta', referencia: ligada.ventaId },
        montoEnCentavos: 11_200,
      });
      const anular = await e.dueno.post(`${VENTAS}/${ligada.ventaId}/anular`, {
        ...{ motivo: 'Se escribió mal', autorizacionId, mercaderia: { volvio: true } },
      });

      expect(venta.id).toBeDefined();
      expect([porLigar.estado, conSuFactura.estado]).toEqual([403, 403]);
      expect(anular.cuerpo.error.codigo, JSON.stringify(anular.cuerpo)).toBe('venta_regularizada');
    });

    expect(await regularizacionesDe(ligada.ventaId)).toEqual([{ vigente: true }]);
  });
});
