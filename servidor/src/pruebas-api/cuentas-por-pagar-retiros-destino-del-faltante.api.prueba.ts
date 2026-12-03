/**
 * El destino del faltante al liquidar un retiro (CT-0d, dictamen 9): lo decide quien liquida, es obligatorio con faltante,
 * sale en el retiro, se borra al reabrir y no se guarda sin faltante.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import {
  registrarRetiro,
  retiroConCheque,
  RUTA_DE_RETIROS,
  sembrarPagoDelRetiro,
} from './soporte/cuentas-por-pagar-retiros.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { saldoDe } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpretirosdest');
});

/** Un retiro de 1,000 con 600 pagados: sobran 400. */
async function retiroConSobrante() {
  const retiro = await registrarRetiro(e.propietario(), retiroConCheque(e, '1000.00'));
  await sembrarPagoDelRetiro(retiro.id, (await e.proveedorConCargo()).cargo, { monto: '600.00' });
  return retiro;
}

const liquidar = (id: string, cuerpo: Record<string, unknown>) =>
  e.propietario().post(`${RUTA_DE_RETIROS}/${id}/liquidar`, { devuelto: '300.00', faltante: '100.00', ...cuerpo });

async function destinoEnBase(id: string): Promise<string | null> {
  const [fila] = await consultar<{ destino: string | null }>(
    'select destino_del_faltante as destino from cuentas_por_pagar.retiros_de_efectivo where id = $1',
    [id],
  );
  return fila!.destino;
}

describe('destino del faltante', () => {
  it('con faltante lo exige y, si falta, no toca el retiro ni Bancos', async () => {
    const retiro = await retiroConSobrante();
    const saldoAntes = await saldoDe(e.propietario(), e.cuentaBancariaId);

    const sinDestino = await liquidar(retiro.id, { motivoDeFaltante: 'Faltó' });
    const destinoRaro = await liquidar(retiro.id, { motivoDeFaltante: 'Faltó', destinoDelFaltante: 'regalo' });

    expect(sinDestino.estado).toBe(400);
    expect(sinDestino.cuerpo.error).toMatchObject({
      codigo: 'destino_del_faltante_obligatorio',
      detalles: { campo: 'destinoDelFaltante' },
    });
    expect(destinoRaro.estado).toBe(400);
    expect(await destinoEnBase(retiro.id)).toBeNull();
    expect(await saldoDe(e.propietario(), e.cuentaBancariaId)).toBe(saldoAntes);
  });

  it('lo guarda y lo muestra en la respuesta y en la ficha', async () => {
    for (const destino of ['perdida', 'cuenta_por_cobrar_al_custodio'] as const) {
      const retiro = await retiroConSobrante();

      const liquidado = await liquidar(retiro.id, { motivoDeFaltante: 'Faltó', destinoDelFaltante: destino });

      expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);
      expect(liquidado.cuerpo.destinoDelFaltante).toBe(destino);
      expect(await destinoEnBase(retiro.id)).toBe(destino);
      const ficha = await e.propietario().get(`${RUTA_DE_RETIROS}/${retiro.id}`);
      expect(ficha.cuerpo.destinoDelFaltante).toBe(destino);
    }
  });

  it('sin faltante no guarda destino aunque lo manden, y al reabrir se borra', async () => {
    const retiro = await retiroConSobrante();

    const sinFaltante = await liquidar(retiro.id, {
      devuelto: '400.00',
      faltante: '0.00',
      destinoDelFaltante: 'perdida',
    });
    expect(sinFaltante.cuerpo.destinoDelFaltante).toBeNull();

    const otro = await retiroConSobrante();
    await liquidar(otro.id, { motivoDeFaltante: 'Faltó', destinoDelFaltante: 'perdida' });
    const reabierto = await e.propietario().post(`${RUTA_DE_RETIROS}/${otro.id}/reabrir`, { motivo: 'Se encontró' });

    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(reabierto.cuerpo.destinoDelFaltante).toBeNull();
    expect(await destinoEnBase(otro.id)).toBeNull();
  });
});
