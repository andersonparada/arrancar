import { beforeAll, describe, expect, it } from 'vitest';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import { facturasDeOrdenes, ORDENES } from './soporte/escenario-de-facturas-de-ordenes.js';
import { bien } from './soporte/escenario-de-ligas.js';
import {
  prepararRecepciones,
  registrarDocumento,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
const {
  propietario,
  lineaDeServicio,
  leer,
  ordenEnviada,
  facturaDeServicio,
  parte,
  cuerpoDe,
  ligar,
  desligar,
  anularDocumento,
  ligasVigentes,
  autorizar,
} = facturasDeOrdenes(() => e);

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'ordenesfacturaprotegida', ['compras', 'bancos', 'cuentas-por-pagar']);
});

describe('lo que protege la liga', () => {
  it('una línea del libro ligada a dos órdenes a la vez nunca pasa de su total, ni con un insert directo', async () => {
    const una = await ordenEnviada(lineaDeServicio());
    const otra = await ordenEnviada(lineaDeServicio());
    const factura = await facturaDeServicio();

    const respuestas = await Promise.all(
      [una, otra].map((orden) =>
        ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '1' })])),
      ),
    );
    const directo = await rechazoDe(
      { cuentaId: e.cuenta.cuentaId },
      `insert into compras.facturas_de_ordenes (empresa_id, liga_id, orden_id, linea_de_orden_id,
         documento_de_compra_id, linea_de_documento_id, cantidad, total, costo, signo, clave_de_idempotencia,
         hash_del_contenido)
       select empresa_id, gen_random_uuid(), $1, $2, documento_de_compra_id, linea_de_documento_id, 1, 1, 0, 1,
         gen_random_uuid(), 'x' from compras.facturas_de_ordenes where documento_de_compra_id = $3`,
      { parametros: [otra.id, otra.lineas[0].id, factura.documentoId], comoDueno: true },
    );

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    expect(await ligasVigentes(factura.documentoId)).toBe(1);
    expect(directo?.codigo).toBe('AR010');
  });

  it('ligar y anular la factura a la vez nunca deja una liga de una anulada; anular suelta, eliminar no', async () => {
    const orden = await ordenEnviada(lineaDeServicio());
    const factura = await facturaDeServicio();

    const [, anulada] = await Promise.all([
      ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '1' })])),
      anularDocumento(factura.documentoId),
    ]);
    const otra = await facturaDeServicio();
    await bien(ligar(otra.documentoId, cuerpoDe([parte(orden, otra.lineaIds[0]!, { cantidad: '1' })])));
    const eliminada = await propietario().delete(`${RUTA_DOCUMENTOS}/${otra.documentoId}`);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await ligasVigentes(factura.documentoId)).toBe(0);
    expect(eliminada.cuerpo.error.codigo).toBe('orden_no_editable');
  });

  it('con la factura autorizada no se desliga, pero la orden y sus líneas sí se cierran', async () => {
    const orden = await ordenEnviada({ ...lineaDeServicio(), cantidad: '2' });
    const otra = await ordenEnviada({ ...lineaDeServicio(), cantidad: '2' });
    const factura = await facturaDeServicio();
    const liga = await bien(
      ligar(
        factura.documentoId,
        cuerpoDe([
          parte(orden, factura.lineaIds[0]!, { cantidad: '1', total: '250.00' }),
          parte(otra, factura.lineaIds[0]!, { cantidad: '1' }),
        ]),
      ),
    );
    await autorizar(factura.documentoId);

    const desligada = await desligar(liga.ligaId);
    const { revision } = await leer(orden.id);
    await bien(propietario().post(`${ORDENES}/${orden.id}/cerrar`, { motivo: 'Lo demás no viene', revision }));
    const linea = `${ORDENES}/${otra.id}/lineas/${otra.lineas[0].id}/cerrar`;
    await bien(propietario().post(linea, { motivo: 'No viene', revision: (await leer(otra.id)).revision }));

    expect(desligada.cuerpo.error.codigo).toContain('autorizado');
    expect((await leer(orden.id)).estado).toBe('cerrada');
    expect(await ligasVigentes(factura.documentoId)).toBe(2);
  });

  it('desligar la nota de una factura autorizada se rechaza', async () => {
    const orden = await ordenEnviada(lineaDeServicio());
    const factura = await facturaDeServicio();
    await bien(ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '1' })])));
    const nota = await registrarDocumento(e, {
      tipo: 'nota_de_credito',
      serie: 'N',
      documentoAfectadoId: factura.documentoId,
      lineas: [{ conceptoId: e.conceptoId, total: '50.00' }],
    });
    const deLaNota = await bien(
      ligar(nota.documentoId, cuerpoDe([parte(orden, nota.lineaIds[0]!, { cantidad: '0' })])),
    );
    await autorizar(factura.documentoId);

    const desligada = await desligar(deLaNota.ligaId);

    expect(desligada.cuerpo.error.codigo).toContain('autorizado');
    expect(await ligasVigentes(nota.documentoId)).toBe(1);
  });
});
