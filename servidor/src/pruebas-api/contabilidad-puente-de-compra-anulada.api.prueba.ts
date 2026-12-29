/**
 * CT-ORI-h1: una compra con partida propia anulada en un mes posterior. Con la partida reversada, la puente la cuenta
 * hasta el día de la reversa; con la partida anulada, nunca. El mayor y el auxiliar coinciden en los dos meses.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  comprar,
  enElInstante,
  exigir,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puenteanulada', { sinCompraPrevia: true });
});

async function diferenciasDeLaPuente(mes: number): Promise<string[]> {
  const respuesta = await p.e.cuenta.propietario.post(`${deMes(mes, 2026)}/revision`);
  exigir(respuesta);
  return (respuesta.cuerpo.hallazgos as { codigo: string; mensaje: string }[])
    .filter(({ mensaje }) => mensaje.includes('1.1 Puente de compras de activos'))
    .map(({ mensaje }) => mensaje);
}

async function comprarYAnularEnMarzo(causa: 'error_de_captura' | 'fel_anulada_por_el_emisor') {
  const { documentoId } = await comprar(p, { fecha: '2026-02-10' });
  exigir(
    await enElInstante('2026-03-05T18:00:00.000Z', () =>
      p.e.cuenta.propietario.post(`/api/libro-de-compras/documentos/${documentoId}/anular`, {
        causa,
        motivo: 'Prueba',
      }),
    ),
  );
}

describe('compra de febrero anulada en marzo', () => {
  it.each(['fel_anulada_por_el_emisor', 'error_de_captura'] as const)(
    'con causa %s la puente cuadra en febrero y en marzo',
    async (causa) => {
      await comprarYAnularEnMarzo(causa);

      expect(await diferenciasDeLaPuente(2)).toEqual([]);
      expect(await diferenciasDeLaPuente(3)).toEqual([]);
    },
  );
});
