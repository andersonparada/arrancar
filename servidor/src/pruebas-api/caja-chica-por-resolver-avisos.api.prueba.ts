/**
 * CC-13: lo que se ve de un documento anulado por su emisor sin resolver: el aviso en el arqueo (la propuesta y el arqueo
 * registrado), el aviso de la disputa vencida y la columna de los reportes.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { RUTA_DE_FONDOS } from './soporte/caja-chica-fondos.js';
import { arquear } from './soporte/caja-chica-arqueos.js';
import { AyudasDeDocumentoAnulado, filaDel } from './soporte/caja-chica-documento-anulado.js';
import { EscenarioDeComprobantes } from './soporte/caja-chica-comprobantes.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeComprobantes;
let a: AyudasDeDocumentoAnulado;

const propuesta = async (fondoId: string) =>
  (await e.propietario().get(`${RUTA_DE_FONDOS}/${fondoId}/arqueos/propuesta`)).cuerpo;

beforeAll(async () => {
  e = await EscenarioDeComprobantes.preparar(entorno, 'cajachicaporresolver');
  a = new AyudasDeDocumentoAnulado(e);
});

describe('el arqueo avisa de los documentos por resolver', () => {
  it('la propuesta y el arqueo registrado traen el aviso', async () => {
    const { fondo } = await a.conFelAnulada('Caja con aviso en el arqueo');

    const sugerida = await propuesta(fondo.id);
    const registrado = await arquear(fondo.id, e.propietario(), {
      conteo: [{ denominacionCentavos: 100, cantidad: Math.round(Number(sugerida.efectivoEsperado)) }],
    });

    expect(sugerida.avisos.join(' ')).toMatch(/1 documento\(s\) anulado\(s\) por su emisor sin resolver/);
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    expect(registrado.cuerpo.avisos.join(' ')).toMatch(/1 documento\(s\) anulado\(s\) por su emisor sin resolver/);
  });

  it('sin documentos por resolver no avisa', async () => {
    const { fondo } = await a.fondoConFactura('Caja sin documentos anulados');

    expect((await propuesta(fondo.id)).avisos.join(' ')).not.toMatch(/sin resolver/);
  });
});

describe('la disputa vencida', () => {
  it('se avisa en la ficha, en la lista y en el arqueo solo cuando el plazo del libro ya pasó', async () => {
    const { fondo, comprobanteId } = await a.conFelAnulada('Caja con la disputa vencida');
    await a.accion(comprobanteId, 'disputa', { motivo: 'Sí pagamos', prueba: 'Cheque 77' });
    expect((await a.ficha(fondo.id)).avisos.join(' ')).not.toMatch(/plazo vencido/);

    await comoPropietario(
      `update libro_de_compras.disputas_de_anulacion d set periodo_limite = date '2020-01-01'
        from caja_chica.comprobantes c where c.documento_de_compra_id = d.documento_id and c.id = $1`,
      [comprobanteId],
    );

    const ficha = await a.ficha(fondo.id);
    expect(ficha).toMatchObject({ documentosPorResolver: 1, disputasVencidas: 1 });
    expect(ficha.avisos.join(' ')).toMatch(/1 disputa\(s\) con el plazo vencido/);
    expect((await propuesta(fondo.id)).avisos.join(' ')).toMatch(/1 disputa\(s\) con el plazo vencido/);
    const lista = (await e.propietario().get(`${RUTA_DE_FONDOS}?estado=todos`)).cuerpo.elementos;
    expect(lista.find((f: any) => f.id === fondo.id)).toMatchObject({ disputasVencidas: 1 });
  });
});

describe('los reportes muestran lo que está por resolver', () => {
  it('CC-R1 cuenta los por resolver del fondo y marca la situación de cada comprobante', async () => {
    const { fondo, comprobanteId } = await a.conFelAnulada('Caja con el reporte por resolver');

    const grupo = filaDel(await a.verReporte(`pendientes-de-reponer?fondoId=${fondo.id}`), fondo.id);

    expect(grupo.porResolver).toBe(1);
    expect(grupo.filas.find((f: any) => f.id === comprobanteId)).toMatchObject({
      situacionDelDocumento: 'por_resolver',
    });
  });

  it('un comprobante normal no trae situación y no cuenta', async () => {
    const { fondo } = await a.fondoConFactura('Caja con el reporte normal');

    const grupo = filaDel(await a.verReporte(`pendientes-de-reponer?fondoId=${fondo.id}`), fondo.id);

    expect(grupo.porResolver).toBe(0);
    expect(grupo.filas[0].situacionDelDocumento).toBeNull();
  });
});
