/**
 * FAC-LLEGA: las lecturas a una fecha anterior a la factura (cuadratura, apertura y reporte semestral) no le restan
 * todavía su IVA al costo, y la factura no se anula mientras su línea esté apartada de «Por recibir».
 */
import { randomUUID } from 'node:crypto';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { LecturasDeLibroYSemestralDrizzle } from '../modulos/inventarios/infraestructura/persistencia/lecturas-de-libro-y-semestral.drizzle.js';
import { describe, expect, it } from 'vitest';
import { armarLaApertura, exigir } from './soporte/apertura-de-inventarios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { descartar, devolver } from './soporte/escenario-de-causa-del-descarte.js';
import { NIT_DEL_PROVEEDOR, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { cerrarLaCarga, saldosDeInventarios } from './soporte/escenario-de-puente-de-inventarios.js';
import {
  lineaDeInventario,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();

async function recibo(e: EscenarioDeRecepciones, numero: string, total: string) {
  return registrarDocumento(e, {
    ...{ tipo: 'recibo', serie: null, numero, autorizacionFel: null, motivoFueraDelLibro: 'sin_fel' },
    ...{ fechaEmision: '2026-01-10', fechaRecepcion: '2026-01-10', datosFiscalesDelProveedor: null },
    lineas: [lineaDeInventario(e, total)],
  });
}

async function anotarFactura(h: EscenarioDeHechosDeInventarios, reciboId: string, total: string) {
  const datos = {
    ...{ tipo: 'factura', tipoDte: 'FACT', serie: 'A', numero: total, autorizacionFel: randomUUID() },
    ...{ nitEmisor: NIT_DEL_PROVEEDOR, fechaEmision: '2026-04-05', fechaRecepcion: '2026-04-05', total },
    datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
  };
  exigir(await h.propietario.post(`${RUTA_DOCUMENTOS}/${reciboId}/factura?ensayo=false`, datos));
  const ficha = exigir(await h.propietario.get(`${RUTA_DOCUMENTOS}/${reciboId}`));
  return ficha.facturaDelRecibo.id as string;
}

const anular = (h: EscenarioDeHechosDeInventarios, documentoId: string) =>
  h.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
    causa: 'fel_anulada_por_el_emisor',
    motivo: 'La anuló el emisor',
  });

const puenteAl = async (h: EscenarioDeHechosDeInventarios, fecha: string) => {
  const saldos = await saldosDeInventarios(h, { fecha, proposito: 'apertura' });
  return saldos.lineas.find(({ rol }) => rol === 'puente_compras_de_inventario')?.montoCentavos ?? 0;
};

const diferenciasDelPuente = async (h: EscenarioDeHechosDeInventarios, corte: string) => {
  const cuadratura = exigir(await h.propietario.get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`));
  return cuadratura.diferencias.filter(({ cuenta }: { cuenta: string }) => cuenta.startsWith('1.2 '));
};

/** La «mercadería en tránsito» del semestral, sin pasar por el reporte: ese pide los meses cerrados. */
async function enTransito({ e }: EscenarioDeHechosDeInventarios, fin: string) {
  const operador = await operadorDeLaCuenta(e.cuenta);
  const lineas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    new LecturasDeLibroYSemestralDrizzle().comprasEnTransito(fin),
  );
  return lineas.map(({ costo }) => costo);
}

/** Dos recibos de enero, uno recibido y otro no; la contabilidad empieza en febrero y las facturas llegan en abril. */
async function preparar() {
  let recibido = { documentoId: '', lineaIds: [''] };
  let sinRecibir = { documentoId: '', lineaIds: [''] };
  const h = await prepararHechosDeInventarios(entorno, 'facllegacortes', {
    inicio: { fecha: '2026-02-01', caso: 'posterior' },
    antesDeIniciar: async (e) => {
      recibido = await recibo(e, 'R-1', '1120.00');
      sinRecibir = await recibo(e, 'R-2', '560.00');
      const renglon = renglonDeRecepcion(e, recibido.lineaIds[0]!, { cantidad: '10', monto: '1120.00' });
      exigir(await recibir(e, [renglon], { fecha: '2026-01-12' }));
      await cerrarLaCarga(e);
    },
  });
  const facturas = [
    await anotarFactura(h, recibido.documentoId, '1120.00'),
    await anotarFactura(h, sinRecibir.documentoId, '560.00'),
  ];
  return { h, facturaDelRecibido: facturas[0]!, facturaSinRecibir: facturas[1]!, lineaId: sinRecibir.lineaIds[0]! };
}

describe('la factura llega después del corte', () => {
  it('la apertura, las cuadraturas y el semestral miran el costo de cada fecha', async () => {
    const { h, facturaDelRecibido, facturaSinRecibir, lineaId } = await preparar();
    expect(await puenteAl(h, '2026-01-31')).toBe(56_000);
    expect(await puenteAl(h, '2026-04-30')).toBe(50_000);

    await armarLaApertura(h);
    exigir(await h.propietario.post('/api/contabilidad/hechos/reprocesar', {}));
    expect(await h.saldo('puente')).toBe(50_000);
    for (const corte of ['2026-02-28', '2026-03-31', '2026-04-30'])
      expect(await diferenciasDelPuente(h, corte), corte).toEqual([]);
    expect(await enTransito(h, '2026-01-31')).toEqual([56_000n]);
    expect(await enTransito(h, '2026-06-30')).toEqual([50_000n]);

    // Apartada después de la factura, su costo neto ya salió del puente: anular dejaría el IVA ahí para siempre.
    await descartar(h, lineaId);
    expect((await anular(h, facturaSinRecibir)).cuerpo.error?.codigo).toBe('costo_del_recibo_ocupado');
    await devolver(h, lineaId);
    exigir(await anular(h, facturaSinRecibir));
    exigir(await anular(h, facturaDelRecibido));

    expect(await h.saldo('puente')).toBe(56_000);
    expect(await diferenciasDelPuente(h, '2026-04-30')).toEqual([]);
    expect(await h.hechosConError()).toEqual([]);
  });
});
