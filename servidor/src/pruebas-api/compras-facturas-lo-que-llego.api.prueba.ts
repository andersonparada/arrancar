import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { facturasDeOrdenes, FACTURAS } from './soporte/escenario-de-facturas-de-ordenes.js';
import { bien, mal } from './soporte/escenario-de-ligas.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
const {
  propietario,
  lineaDeBodega,
  ordenEnviada,
  recibido,
  facturaDeBodega,
  parte,
  cuerpoDe,
  ligar,
  desligar,
  deLaOrden,
  anularDocumento,
  autorizar,
} = facturasDeOrdenes(() => e);

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'ordeneslollegado', ['compras', 'bancos', 'cuentas-por-pagar']);
});

const llegoDespues = (ligaId: string, claveDeIdempotencia = crypto.randomUUID()) =>
  propietario().post(`${FACTURAS}/ligas/${ligaId}/bodega`, {
    claveDeIdempotencia,
    motivoDeLaDiferencia: 'El precio subió',
  });

const enBodega = (documentoId: string) =>
  consultar<{ cantidad: string; facturado: string; estado: string }>(
    `select g.cantidad::float8::text as cantidad, g.costo_facturado::text as facturado, f.estado
     from inventarios.renglones_de_facturas_de_entradas g
     join inventarios.facturas_de_entradas f on f.id = g.factura_de_entrada_id
     where f.documento_de_compra_id = $1 order by g.creado_en, g.cantidad desc`,
    [documentoId],
  );

const pendiente = async (ordenId: string) => (await deLaOrden(ordenId)).facturas[0].porLigarEnBodega as boolean;

/** 40 sacos facturados en Q11,200.00 con IVA: Q10,000.00 de costo. Llegan 25 antes de ligar. */
async function ligadaConUnaParte() {
  const orden = await ordenEnviada(lineaDeBodega());
  await recibido(orden, '25');
  const factura = await facturaDeBodega('11200.00');
  const cuerpo = cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '40' })]);
  const { ligaId } = await bien(ligar(factura.documentoId, cuerpo));
  return { orden, factura, ligaId: ligaId as string };
}

describe('lo que llega después de ligar la factura', () => {
  it('se liga en bodega sin desligar, aun autorizada, y no dos veces; desligar suelta todo', async () => {
    const { orden, factura, ligaId } = await ligadaConUnaParte();
    expect(await pendiente(orden.id)).toBe(false);
    await autorizar(factura.documentoId);
    await recibido(orden, '15');
    expect(await pendiente(orden.id)).toBe(true);

    const clave = crypto.randomUUID();
    await bien(llegoDespues(ligaId, clave));
    await bien(llegoDespues(ligaId, clave));

    expect(await pendiente(orden.id)).toBe(false);
    expect(await enBodega(factura.documentoId)).toEqual([
      { cantidad: '25', facturado: '6250.00', estado: 'vigente' },
      { cantidad: '15', facturado: '3750.00', estado: 'vigente' },
    ]);
    await mal(llegoDespues(ligaId), 'orden_no_editable');
    expect((await desligar(ligaId)).estado).toBeGreaterThanOrEqual(400);
  });

  it('desligar deshace también lo ligado después, y el documento se puede anular', async () => {
    const { orden, factura, ligaId } = await ligadaConUnaParte();
    await recibido(orden, '15');
    await bien(llegoDespues(ligaId));

    expect((await desligar(ligaId)).estado).toBe(204);

    expect((await enBodega(factura.documentoId)).map((fila) => fila.estado)).toEqual(['anulado', 'anulado']);
    await bien(anularDocumento(factura.documentoId));
  });

  it('si la factura se ligó antes de cualquier recibo, se liga al llegar', async () => {
    const orden = await ordenEnviada(lineaDeBodega());
    const factura = await facturaDeBodega('11200.00');
    const cuerpo = cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '40' })]);
    const { ligaId } = await bien(ligar(factura.documentoId, cuerpo));
    await mal(llegoDespues(ligaId), 'orden_no_editable');
    await recibido(orden, '40');

    await bien(llegoDespues(ligaId));

    expect(await enBodega(factura.documentoId)).toEqual([{ cantidad: '40', facturado: '10000.00', estado: 'vigente' }]);
    expect((await desligar(ligaId)).estado).toBe(204);
  });
});
