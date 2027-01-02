/**
 * VCJ-9: el reintento de «Venta con factura», lo que se rechaza sin ligar, lo que dice una venta ya ligada, la bandeja
 * de la SAT con filas sin contestar y el saldo a una fecha alrededor de un traslado deshecho.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  filaDeEmitidos,
  listarEmitidos,
  registrarEmitidos,
  RUTA_DTE_EMITIDOS,
  subirEmitidos,
  xlsDeEmitidos,
} from './soporte/escenario-de-bandeja-de-ventas.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import { conFactura, prepararConFactura, REGISTRAR_CON_FACTURA } from './ventas-con-factura.soporte.js';
import type { EscenarioConFactura } from './ventas-con-factura.soporte.js';
import {
  anularFactura,
  conceptoDelMaiz,
  facturaDeUnQuintal,
  regularizacionesDe,
  unQuintal,
} from './ventas-ligadas.soporte.js';
import { autorizarVenta, P, VENTAS } from './ventas-y-cobros.soporte.js';

const REPORTES = `/api/${P}/reportes`;
const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let conceptoId: string;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ligarestos');
  conceptoId = await conceptoDelMaiz(e);
});

const alVender = (ventaId: string, cambios: Record<string, unknown> = {}) =>
  conFactura(e, { total: '112.00', condicion: 'contado', lineas: [], ventasAnotadas: [ventaId], ...cambios });

describe('«Venta con factura»', () => {
  it('enviar otra vez el «sí» ya guardado responde lo mismo; otra factura, que ya está ligada', async () => {
    const venta = await unQuintal(e);
    const pedido = alVender(venta.id);

    const primera = await e.dueno.post(REGISTRAR_CON_FACTURA, pedido);
    const otraVez = await e.dueno.post(REGISTRAR_CON_FACTURA, pedido);
    const distinta = await e.dueno.post(REGISTRAR_CON_FACTURA, alVender(venta.id));

    expect([primera.estado, otraVez.estado], JSON.stringify(otraVez.cuerpo)).toEqual([201, 201]);
    expect(otraVez.cuerpo.id).toBe(primera.cuerpo.id);
    expect(distinta.cuerpo.error.mensaje, JSON.stringify(distinta.cuerpo)).toContain('ya está ligada');
    expect(await regularizacionesDe(venta.id)).toEqual([{ vigente: true }]);
  });

  it('si la venta ya lleva esta misma factura, dice que ya quedó registrada y no que lleva otra', async () => {
    const venta = await unQuintal(e);
    const pedido = alVender(venta.id);
    const primera = await e.dueno.post(REGISTRAR_CON_FACTURA, pedido);
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);

    // Como al registrarla en la ficha de la venta, en otra pestaña: otra autorización, la misma serie y número.
    const otraVez = await e.dueno.post(REGISTRAR_CON_FACTURA, { ...alVender(venta.id), numero: pedido.numero });

    expect(otraVez.cuerpo.error, JSON.stringify(otraVez.cuerpo)).toMatchObject({
      codigo: 'documento_repetido',
      mensaje: expect.stringContaining(`${pedido.serie}-${pedido.numero} ya quedó registrada`),
      detalles: { ventaId: venta.id },
    });
  });

  it.each(['fechaDelImpuesto', 'motivoDelImpuesto'])('sin ligar, rechaza %s diciéndolo', async (campo) => {
    const pedido = conFactura(e, { [campo]: campo === 'fechaDelImpuesto' ? HOY : 'Porque sí' });

    const respuesta = await e.dueno.post(REGISTRAR_CON_FACTURA, pedido);

    expect(respuesta.estado).toBe(400);
    expect(JSON.stringify(respuesta.cuerpo)).toContain('El mes del impuesto solo se elige al ligar');
  });
});

describe('una venta ya ligada', () => {
  it('no se devuelve ni se anula sin nombrar su factura, y el reporte la dice', async () => {
    const venta = await unQuintal(e);
    const pedido = facturaDeUnQuintal(e, conceptoId, { ventasAnotadas: [venta.id] });
    expect((await e.dueno.post(LIBRO, pedido)).estado).toBe(201);
    const nombre = `LG-${pedido.numero}`;

    const devolver = await e.dueno.get(`${VENTAS}/${venta.id}/devolucion`);
    const autorizacionId = await autorizarVenta(e, {
      ...{ accion: 'anular_venta', referencia: venta.id },
      montoEnCentavos: 11_200,
    });
    const anular = await e.dueno.post(`${VENTAS}/${venta.id}/anular`, {
      ...{ motivo: 'Se escribió mal', autorizacionId, mercaderia: { volvio: true } },
    });
    const reporte = await e.dueno.get(`${REPORTES}/ventas-de-control?desde=${HOY}&hasta=${HOY}`);

    expect(devolver.cuerpo.error.mensaje, JSON.stringify(devolver.cuerpo)).toContain(nombre);
    expect(anular.cuerpo.error.mensaje, JSON.stringify(anular.cuerpo)).toContain(nombre);
    expect(JSON.stringify(reporte.cuerpo)).toContain(`"factura":"${nombre}"`);
  });
});

describe('la bandeja de la SAT', () => {
  it('registra las filas sin pregunta y deja la otra hasta que se conteste', async () => {
    const venta = await unQuintal(e);
    const filas = [
      filaDeEmitidos({ 'Gran Total (Moneda Original)': '112', 'IVA (monto de este impuesto)': '12' }),
      filaDeEmitidos({ 'Gran Total (Moneda Original)': '560', 'IVA (monto de este impuesto)': '60' }),
    ];
    const subida = await subirEmitidos(e.dueno, xlsDeEmitidos(filas));
    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    const dtes = await listarEmitidos(e.dueno, `?loteId=${subida.cuerpo.lote.id}`);
    const ids = dtes.map(({ id }) => id as string);
    const conVenta = dtes.find(({ total }) => Number(total) === 112)!.id as string;
    await e.dueno.post(`${RUTA_DTE_EMITIDOS}/completar`, {
      ids,
      cambios: { clienteId: e.clienteId, conceptoDeIngresoId: conceptoId, destino: 'ninguno' },
    });

    const primera = await registrarEmitidos(e.dueno, ids);
    const pendientes = await listarEmitidos(e.dueno, `?loteId=${subida.cuerpo.lote.id}&estado=pendiente`);
    const contestada = await registrarEmitidos(e.dueno, [conVenta], {
      respuestas: [{ id: conVenta, ventasAnotadas: [venta.id] }],
    });

    expect(
      pendientes.map(({ id }) => id),
      JSON.stringify(primera.cuerpo),
    ).toEqual([conVenta]);
    expect(contestada.estado, JSON.stringify(contestada.cuerpo)).toBe(200);
    expect(await regularizacionesDe(venta.id)).toEqual([{ vigente: true }]);
  });
});

/** Corre las fechas hacia atrás por la base: por la API todo pasa hoy y el tramo quedaría vacío. */
async function haceSemanas(ventaId: string, documentoId: string): Promise<void> {
  const [cargo] = await comoPropietario<{ id: string }>(
    `select id from cuentas_por_cobrar.documentos where venta_id = $1 and origen = 'venta_de_control'`,
    [ventaId],
  );
  await comoPropietario('update cuentas_por_cobrar.documentos set fecha_emision = $2, vencimiento = $2 where id = $1', [
    cargo!.id,
    haceDias(20),
  ]);
  await comoPropietario(
    `update cuentas_por_cobrar.documentos set fecha_emision = $2, vencimiento = $3,
       anulado_en = $4 where documento_id = $1`,
    [documentoId, haceDias(15), haceDias(15), `${haceDias(5)}T18:00:00Z`],
  );
  await comoPropietario(
    'update cuentas_por_cobrar.sustituciones_anuladas set desde = $2, hasta = $3 where documento_id = $1',
    [cargo!.id, haceDias(15), haceDias(5)],
  );
}

describe('el saldo a una fecha alrededor de un traslado deshecho', () => {
  it('es el mismo antes, durante y después: nunca cuenta dos veces', async () => {
    const otro = await e.cuenta.propietario.post('/api/terceros', {
      ...{ tipo: 'juridica', razonSocial: 'Deudor aparte', papel: { tipo: 'cliente', clase: 'directo' } },
    });
    const ficha = await e.dueno.get(`/api/terceros/${otro.cuerpo.id}`);
    const clienteId = ficha.cuerpo.cliente.id as string;
    const venta = await unQuintal(e, { fiado: true, clienteId });
    const ligada = await e.dueno.post(
      LIBRO,
      facturaDeUnQuintal(e, conceptoId, { clienteId, ventasAnotadas: [venta.id], esOtraVenta: false }),
    );
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
    await anularFactura(e, ligada.cuerpo.documento.id);
    await haceSemanas(venta.id, ligada.cuerpo.documento.id);

    for (const corte of [haceDias(18), haceDias(15), haceDias(10), haceDias(5), HOY]) {
      const { cuerpo } = await e.dueno.get(`${REPORTES}/saldos-por-cliente?corte=${corte}&clienteId=${clienteId}`);
      expect([corte, JSON.stringify(cuerpo)]).toEqual([corte, expect.stringContaining('"112.00"')]);
      expect(JSON.stringify(cuerpo)).not.toContain('224.00');
    }
  });
});
