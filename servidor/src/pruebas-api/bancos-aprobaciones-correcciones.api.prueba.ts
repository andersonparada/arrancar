/**
 * AB-3: correcciones de la revisión: dos aprobaciones a la vez de solicitudes de cheque de la misma chequera no emiten
 * el mismo cheque, y lo anulado ya no cuenta como «sin referencia del banco».
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  HOY,
  RUTA,
  cuerpos,
  prepararResolucion,
  solicitar,
  type EscenarioDeResolucion,
} from './soporte/resolver-solicitudes.js';

const entorno = usarEntornoApi();
let s: EscenarioDeResolucion;

beforeAll(async () => {
  s = await prepararResolucion(entorno, 'abcorreccion');
});

describe('dos solicitudes de cheque de la misma chequera aprobadas a la vez', () => {
  it('cada una emite un cheque distinto y ningún movimiento queda sin cheque', async () => {
    const ids = [
      await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Cruce uno' })),
      await solicitar(s, cuerpos(s).cheque({ monto: '260.00', beneficiario: 'Cruce dos' })),
    ];

    const respuestas = await Promise.all([
      s.aprobador.post(`${RUTA}/${ids[0]}/aprobar`),
      s.otroAprobador.post(`${RUTA}/${ids[1]}/aprobar`),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([200, 200]);
    const [fila] = await comoPropietario<{ movimientos: string; con_cheque: string }>(
      `select count(*)::text as movimientos, count(ch.id)::text as con_cheque
         from bancos.movimientos m left join bancos.cheques ch on ch.movimiento_id = m.id
        where m.beneficiario in ('Cruce uno', 'Cruce dos')`,
      [],
    );
    expect(fila).toEqual({ movimientos: '2', con_cheque: '2' });
  });
});

describe('una nota aprobada y luego anulada', () => {
  it('sale de las solicitudes sin referencia y del aviso', async () => {
    const id = await solicitar(s, cuerpos(s).nota({ monto: '270.00', beneficiario: 'Nota anulada' }));
    const aprobada = await s.aprobador.post(`${RUTA}/${id}/aprobar`);
    await comoPropietario(`update bancos.solicitudes set resuelta_en = now() - interval '10 days' where id = $1`, [id]);
    const antes = await s.aprobador.get(`${RUTA}?sinReferencia=true`);

    const anulada = await s.e.propietario.post(`/api/bancos/notas/${aprobada.cuerpo.movimientoId}/anular`, {
      motivo: 'El banco no la ejecutó',
      fecha: HOY,
    });
    const despues = await s.aprobador.get(`${RUTA}?sinReferencia=true`);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const idsAntes = antes.cuerpo.solicitudes.map((x: { id: string }) => x.id);
    const idsDespues = despues.cuerpo.solicitudes.map((x: { id: string }) => x.id);
    expect(idsAntes).toContain(id);
    expect(idsDespues).not.toContain(id);
    expect(despues.cuerpo.avisos).toHaveLength(0);
  });
});
