/**
 * AB-7 (QA): bordes de las aprobaciones: montos mal formados, textos largos, doble clic al solicitar, aprobar con la
 * chequera inactiva, ids y páginas mal escritos, y que el dinero cuadre a centavos entre lo solicitado y lo registrado.
 * Una sola empresa para todo el archivo (el inicio de sesión se limita a diez por minuto).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA,
  cuerpos,
  prepararResolucion,
  solicitar,
  type EscenarioDeResolucion,
} from './soporte/resolver-solicitudes.js';

const entorno = usarEntornoApi();
let s: EscenarioDeResolucion;

beforeAll(async () => {
  s = await prepararResolucion(entorno, 'abbordes');
});

describe('montos que no son dinero', () => {
  it.each(['0.00', '-5.00', '300.001', '1e3', '1,000.00', '', 'abc', ' '])('«%s» no se solicita', async (monto) => {
    const respuesta = await s.e.propietario.post(RUTA, cuerpos(s).cheque({ monto }));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(respuesta.estado).toBeLessThan(500);
  });

  it('un monto sin decimales o con uno se guarda a dos decimales exactos', async () => {
    const id = await solicitar(s, cuerpos(s).nota({ monto: '260.5', beneficiario: 'Decimales' }));
    const [fila] = await comoPropietario<{ monto: string }>(
      'select monto::text from bancos.solicitudes where id = $1',
      [id],
    );

    expect(fila!.monto).toBe('260.50');
  });
});

describe('textos largos', () => {
  it('el beneficiario de 151 caracteres y la referencia de 151 dan 400, no 500', async () => {
    const largo = await s.e.propietario.post(RUTA, cuerpos(s).cheque({ beneficiario: 'B'.repeat(151) }));
    const referencia = await s.e.propietario.post(RUTA, cuerpos(s).nota({ referencia: 'R'.repeat(151) }));

    expect(largo.estado).toBe(400);
    expect(referencia.estado).toBe(400);
  });

  it('el motivo de rechazo de 301 caracteres se rechaza', async () => {
    const id = await solicitar(s, cuerpos(s).nota({ monto: '260.00', beneficiario: 'Motivo largo' }));

    const respuesta = await s.aprobador.post(`${RUTA}/${id}/rechazar`, { motivo: 'm'.repeat(301) });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
  });
});

describe('doble clic al solicitar', () => {
  it('dos envíos iguales a la vez dan dos solicitudes con número distinto y sin error', async () => {
    const cuerpo = cuerpos(s).nota({ monto: '270.00', beneficiario: 'Doble clic' });

    const [a, b] = await Promise.all([s.e.propietario.post(RUTA, cuerpo), s.e.propietario.post(RUTA, cuerpo)]);

    expect([a.estado, b.estado], JSON.stringify([a.cuerpo, b.cuerpo])).toEqual([201, 201]);
    expect(a.cuerpo.numero).not.toBe(b.cuerpo.numero);
  });
});

describe('ids y páginas mal escritos', () => {
  it('un id que no es UUID da 400 y uno que no existe da 404', async () => {
    expect((await s.aprobador.get(`${RUTA}/no-es-uuid`)).estado).toBe(400);
    expect((await s.aprobador.get(`${RUTA}/${crypto.randomUUID()}`)).estado).toBe(404);
    expect((await s.aprobador.post(`${RUTA}/${crypto.randomUUID()}/aprobar`)).estado).toBe(404);
  });

  it.each(['0', '-1', 'abc', '1.5'])('la página «%s» de la bandeja no da 500', async (pagina) => {
    const respuesta = await s.aprobador.get(`${RUTA}?pagina=${pagina}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(500);
  });

  it('el reporte con fechas invertidas no da 500', async () => {
    const respuesta = await s.e.propietario.get(`${RUTA}/reporte?desde=2026-12-31&hasta=2026-01-01`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(500);
  });
});

describe('la chequera cambia entre la solicitud y la aprobación', () => {
  it('con la chequera inactiva la aprobación falla con un error esperado y la solicitud sigue pendiente', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '260.00', beneficiario: 'Chequera inactiva' }));
    const inactivada = await s.e.propietario.post(`/api/bancos/chequeras/${s.e.chequeraId}/inactivar`);
    expect(inactivada.estado, JSON.stringify(inactivada.cuerpo)).toBeLessThan(300);

    const aprobada = await s.aprobador.post(`${RUTA}/${id}/aprobar`);
    await s.e.propietario.post(`/api/bancos/chequeras/${s.e.chequeraId}/reactivar`);
    const ficha = await s.aprobador.get(`${RUTA}/${id}`);

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(aprobada.estado).toBeLessThan(500);
    expect(ficha.cuerpo.estado).toBe('solicitada');
    expect(ficha.cuerpo.aprobaciones).toHaveLength(0);
  });
});

describe('el dinero cuadra', () => {
  it('lo aprobado se registra con el monto exacto del pedido y no queda nada a medias', async () => {
    const id = await solicitar(s, cuerpos(s).nota({ monto: '260.35', beneficiario: 'Cuadre exacto' }));

    const aprobada = await s.aprobador.post(`${RUTA}/${id}/aprobar`);

    const [nota] = await comoPropietario<{ monto: string; tipo: string }>(
      'select monto::text, tipo from bancos.movimientos where id = $1',
      [aprobada.cuerpo.movimientoId],
    );
    expect(nota).toEqual({ monto: '260.35', tipo: 'debito' });
  });
});
