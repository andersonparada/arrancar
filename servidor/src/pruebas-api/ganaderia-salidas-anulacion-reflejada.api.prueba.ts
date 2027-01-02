/** VISTA-98-C: «Reflejar anulación de la SAT» con Ventas y cobros apagado también avisa a la venta de ganado. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { filaDeEmitidos, subirEmitidos, xlsDeEmitidos } from './soporte/escenario-de-bandeja-de-ventas.js';
import {
  CARTERA,
  porLibro,
  prepararRespaldos,
  VENTAS_DE_GANADO,
  type Respaldos,
} from './soporte/escenario-de-respaldos-de-ganado.js';

const entorno = usarEntornoApi();
let r: Respaldos;

beforeAll(async () => {
  r = await prepararRespaldos(entorno, 'ganreflejada');
});

async function subirALaBandeja(autorizacion: string, cambios: Record<string, string> = {}) {
  const fila = filaDeEmitidos({
    ...{ 'Número de Autorización': autorizacion, 'Tipo de DTE (nombre)': 'FPEQ', ...cambios },
  });
  const subida = await subirEmitidos(r.e.dueno, xlsDeEmitidos([fila]));
  expect(subida.estado, JSON.stringify(subida.cuerpo)).toBeLessThan(300);
}

async function reflejarConVentasYCobrosApagado(documentoId: string) {
  const clave = [r.e.cuenta.cuentaId, CARTERA];
  await comoPropietario('delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = $2', clave);
  try {
    return await r.e.dueno.post(`/api/libro-de-ventas/documentos/${documentoId}/reflejar-anulacion-sat`, {});
  } finally {
    await comoPropietario('insert into core.cuenta_modulos (cuenta_id, modulo_clave) values ($1, $2)', clave);
  }
}

describe('reflejar la anulación de la SAT de la factura de una venta de ganado', () => {
  it('la venta de ganado dice que su documento se anuló', async () => {
    const autorizacionFel = randomUUID().toUpperCase();
    const ganado = await r.ventaDeGanado();
    const factura = await r.e.factura('20.00', {
      ...{ autorizacionFel, tipoDte: 'FPEQ', tipo: undefined, clienteId: r.e.clienteId },
    });
    expect(factura.cuerpo.documento, JSON.stringify(factura.cuerpo)).toMatchObject({ destino: CARTERA });
    await r.ligada(ganado, porLibro(autorizacionFel));
    await subirALaBandeja(autorizacionFel, { Estado: 'Anulado', 'Marca de anulado': 'Si' });

    const reflejo = await reflejarConVentasYCobrosApagado(factura.cuerpo.documento.id);

    expect(reflejo.estado, JSON.stringify(reflejo.cuerpo)).toBe(200);
    const { cuerpo } = await r.e.cuenta.propietario.get(`${VENTAS_DE_GANADO}/${ganado}`);
    expect(cuerpo).toMatchObject({ documentoAnulado: true });
  });
});
