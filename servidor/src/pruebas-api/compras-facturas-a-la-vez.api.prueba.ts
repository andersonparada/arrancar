/** ORD-C4 con dos conexiones: cada par de caminos que cambia una misma factura, en los dos órdenes de llegada. */
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { facturasDeOrdenes } from './soporte/escenario-de-facturas-de-ordenes.js';
import { bien } from './soporte/escenario-de-ligas.js';
import {
  prepararRecepciones,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
const o = facturasDeOrdenes(() => e);

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'ordenesfacturaalavez', ['compras', 'bancos', 'cuentas-por-pagar']);
});

type Respuesta = { estado: number; cuerpo: any };

const esperandoCandado = async () =>
  (
    await comoPropietario<{ n: number }>(
      `select count(*)::int as n from pg_stat_activity
       where datname = current_database() and wait_event_type = 'Lock'`,
      [],
    )
  )[0]!.n;

/**
 * Tiene tomada la fila del documento mientras llegan las dos operaciones, una tras otra: las dos deben esperarla, y la
 * base se la da en el orden en que llegaron.
 */
async function enFila(documentoId: string, operaciones: (() => PromiseLike<Respuesta>)[]): Promise<Respuesta[]> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query('select 1 from libro_de_compras.documentos where id = $1 for update', [documentoId]);
    const enCurso: Promise<Respuesta>[] = [];
    for (const operacion of operaciones) {
      enCurso.push(Promise.resolve(operacion().then((respuesta) => respuesta)));
      await expect.poll(esperandoCandado, { timeout: 10_000 }).toBe(enCurso.length);
    }
    await conexion.query('commit');
    return await Promise.all(enCurso);
  } finally {
    await conexion.end();
  }
}

/** Orden de 40 con su factura ligada antes de que llegue nada, y después 24 recibidos; la factura ya registrada. */
async function conReciboYPorPagar() {
  const orden = await o.ordenEnviada(o.lineaDeBodega());
  const factura = await o.facturaDeBodega('11424.00');
  const datos = o.parte(orden, factura.lineaIds[0]!, { cantidad: '40' });
  await bien(o.ligar(factura.documentoId, o.cuerpoDe([datos])));
  const recibo = await o.recibido(orden, '24');
  const [porPagar] = await consultar<{ id: string }>(
    'select id from cuentas_por_pagar.documentos where documento_id = $1',
    [factura.documentoId],
  );
  const ruta = '/api/cuentas-por-pagar/documentos';
  await bien(o.propietario().post(`${ruta}/registrar`, { documentos: [{ id: porPagar!.id }] }));
  return {
    documentoId: factura.documentoId,
    autorizar: () => o.propietario().post(`${ruta}/autorizar`, { ids: [porPagar!.id] }),
    anularRecibo: () => o.propietario().post(`/api/compras/recepciones/${recibo.id}/anular`, { motivo: 'Mal' }),
  };
}

describe('autorizar el pago mientras se anula el recibo', () => {
  it('si llega primero la anulación, las dos quedan; si llega primero la autorización, el recibo no se anula', async () => {
    const uno = await conReciboYPorPagar();
    const [anulado, despues] = await enFila(uno.documentoId, [uno.anularRecibo, uno.autorizar]);
    const dos = await conReciboYPorPagar();
    const [autorizado, rechazado] = await enFila(dos.documentoId, [dos.autorizar, dos.anularRecibo]);

    expect([anulado!.estado, despues!.estado, autorizado!.estado]).toEqual([200, 200, 200]);
    expect(rechazado!.cuerpo.error.codigo).toContain('autorizado');
  });
});

describe('recibir directo de la factura mientras se liga a la orden', () => {
  it('en cualquier orden caben las dos y la entrada de la orden toma su costo completo', async () => {
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const orden = await o.ordenEnviada(o.lineaDeBodega());
      await o.recibido(orden, '24');
      const factura = await o.facturaDeBodega('11424.00');
      const lineaId = factura.lineaIds[0]!;
      const renglon = renglonDeRecepcion(e, lineaId, { cantidad: '16', monto: '4080.00' });

      const [directa, ligada] = await Promise.all([
        recibir(e, [renglon], { motivoDeOtraEntrega: 'Es otra entrega' }),
        o.ligar(factura.documentoId, o.cuerpoDe([o.parte(orden, lineaId, { cantidad: '40' })])),
      ]);
      const facturado = await consultar<{ cantidad: string; facturado: string }>(
        `select cantidad::float8::text as cantidad, costo_facturado::text as facturado
         from inventarios.renglones_de_facturas_de_entradas where linea_de_documento_id = $1 and vigente`,
        [lineaId],
      );

      expect([directa.estado, ligada.estado], JSON.stringify([directa.cuerpo, ligada.cuerpo])).toEqual([201, 201]);
      expect(facturado).toEqual([{ cantidad: '24', facturado: '6120.00' }]);
    }
  });
});

describe('ligar una nota de crédito mientras se anula', () => {
  async function nota() {
    const orden = await o.ordenEnviada(o.lineaDeServicio());
    const factura = await o.facturaDeServicio();
    const datos = o.parte(orden, factura.lineaIds[0]!, { cantidad: '1' });
    await bien(o.ligar(factura.documentoId, o.cuerpoDe([datos])));
    const deCredito = await registrarDocumento(e, {
      ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: factura.documentoId },
      lineas: [{ conceptoId: e.conceptoId, total: '50.00' }],
    });
    const cuerpo = o.cuerpoDe([o.parte(orden, deCredito.lineaIds[0]!, { cantidad: '0' })]);
    return {
      documentoId: deCredito.documentoId,
      ligar: () => o.ligar(deCredito.documentoId, cuerpo),
      anular: () => o.anularDocumento(deCredito.documentoId),
    };
  }

  it('nunca queda una liga de una nota anulada, llegue primero la que llegue', async () => {
    const uno = await nota();
    const [ligada, anulada] = await enFila(uno.documentoId, [uno.ligar, uno.anular]);
    const dos = await nota();
    const [antes, tarde] = await enFila(dos.documentoId, [dos.anular, dos.ligar]);

    expect([ligada!.estado, anulada!.estado, antes!.estado]).toEqual([201, 200, 200]);
    expect(tarde!.estado, JSON.stringify(tarde!.cuerpo)).toBe(422);
    expect(await o.ligasVigentes(uno.documentoId)).toBe(0);
    expect(await o.ligasVigentes(dos.documentoId)).toBe(0);
  });
});
