/**
 * AB-3: la referencia del banco de lo aprobado (con y sin auditoría), el aviso de referencias pendientes y el reporte
 * «Solicitudes de pago» con su Excel.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';
import {
  RUTA,
  cuerpos,
  prepararResolucion,
  solicitar,
  type EscenarioDeResolucion,
} from './soporte/resolver-solicitudes.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
let s: EscenarioDeResolucion;
let registrador: ClienteApi;

beforeAll(async () => {
  s = await prepararResolucion(entorno, 'abreferencia');
  registrador = await crearUsuarioConPermisos(entorno, s.e.cuenta, {
    nombres: 'Registra',
    apellidos: 'Referencias abreferencia',
    permisos: ['bancos.solicitudes.ver', 'bancos.solicitudes.registrar-referencia'],
  });
});

/** Pide y aprueba (un solo aprobador) y devuelve la solicitud aprobada. */
async function aprobada(cuerpo: Record<string, unknown>) {
  const id = await solicitar(s, cuerpo);
  const respuesta = await s.aprobador.post(`${RUTA}/${id}/aprobar`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { id: string; movimientoId: string | null; transferenciaId: string | null };
}

const referenciaDe = async (movimientoId: string) => {
  const [fila] = await comoPropietario<{ referencia: string | null }>(
    'select referencia from bancos.movimientos where id = $1',
    [movimientoId],
  );
  return fila!.referencia;
};

describe('registrar la referencia del banco', () => {
  it('en una nota sin referencia: se escribe, queda quién y cuándo, y no es una corrección', async () => {
    const { id, movimientoId } = await aprobada(cuerpos(s).nota({ monto: '250.00', beneficiario: 'Ref nota' }));
    const antes = await registrador.get(`${RUTA}/${id}`);

    const respuesta = await registrador.post(`${RUTA}/${id}/referencia`, { referencia: ' BANCA-001 ' });

    expect(antes.cuerpo.puedeRegistrarReferencia).toBe(true);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ ejecutadaEn: expect.any(String), ejecutadaPor: expect.any(String) });
    expect(await referenciaDe(movimientoId!)).toBe('BANCA-001');
    expect(await auditoriaDe(movimientoId!)).toEqual([]);
  });

  it('si ya había una referencia y cambia, queda en la auditoría «corregir» con cómo estaba', async () => {
    const { id, movimientoId } = await aprobada(
      cuerpos(s).nota({ monto: '250.00', beneficiario: 'Ref cambia', referencia: 'PEDIDA' }),
    );

    const respuesta = await registrador.post(`${RUTA}/${id}/referencia`, { referencia: 'BANCA-002' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await referenciaDe(movimientoId!)).toBe('BANCA-002');
    expect(await auditoriaDe(movimientoId!)).toEqual([
      { accion: 'corregir', motivo: null, recurso: 'bancos.movimientos' },
    ]);
  });

  it('en una transferencia: la misma referencia en la transferencia y en sus dos notas', async () => {
    const { id, transferenciaId } = await aprobada(cuerpos(s).transferencia({ monto: '250.00' }));

    const respuesta = await registrador.post(`${RUTA}/${id}/referencia`, { referencia: 'ACH-77' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const [transferencia] = await comoPropietario('select referencia from bancos.transferencias where id = $1', [
      transferenciaId,
    ]);
    const notas = await comoPropietario('select referencia from bancos.movimientos where transferencia_id = $1', [
      transferenciaId,
    ]);
    expect(transferencia).toEqual({ referencia: 'ACH-77' });
    expect(notas).toEqual([{ referencia: 'ACH-77' }, { referencia: 'ACH-77' }]);
  });

  it('un cheque no lleva referencia del banco, y lo no aprobado tampoco', async () => {
    const deCheque = await aprobada(cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Ref cheque' }));
    const pendiente = await solicitar(s, cuerpos(s).nota({ monto: '250.00', beneficiario: 'Ref pendiente' }));

    const cheque = await registrador.post(`${RUTA}/${deCheque.id}/referencia`, { referencia: 'X' });
    const sinAprobar = await registrador.post(`${RUTA}/${pendiente}/referencia`, { referencia: 'X' });

    expect(cheque.estado).toBe(422);
    expect(cheque.cuerpo.error.codigo).toBe('solicitud_sin_referencia_del_banco');
    expect(sinAprobar.estado).toBe(422);
    expect(sinAprobar.cuerpo.error.codigo).toBe('solicitud_no_aprobada');
  });

  it('pide el permiso propio y una referencia escrita', async () => {
    const { id } = await aprobada(cuerpos(s).nota({ monto: '250.00', beneficiario: 'Ref permisos' }));

    expect((await s.aprobador.post(`${RUTA}/${id}/referencia`, { referencia: 'X' })).estado).toBe(403);
    expect((await registrador.post(`${RUTA}/${id}/referencia`, { referencia: '  ' })).estado).toBe(400);
  });
});

describe('aviso de referencias pendientes', () => {
  it('avisa de lo aprobado hace más de los días de la variable y se apaga al registrar la referencia', async () => {
    const { id } = await aprobada(cuerpos(s).nota({ monto: '250.00', beneficiario: 'Aviso vencido' }));
    await comoPropietario(`update bancos.solicitudes set resuelta_en = now() - interval '10 days' where id = $1`, [id]);

    const con = await registrador.get(`${RUTA}?sinReferencia=true`);
    await registrador.post(`${RUTA}/${id}/referencia`, { referencia: 'LISTA-1' });
    const sin = await registrador.get(`${RUTA}?sinReferencia=true`);

    expect(con.cuerpo.avisos).toHaveLength(1);
    expect(con.cuerpo.avisos[0]).toMatchObject({ codigo: 'referencias_pendientes' });
    expect(con.cuerpo.solicitudes.map((solicitud: { id: string }) => solicitud.id)).toContain(id);
    expect(sin.cuerpo.solicitudes.map((solicitud: { id: string }) => solicitud.id)).not.toContain(id);
  });
});

describe('reporte «Solicitudes de pago»', () => {
  it('trae cada solicitud con quién pidió y aprobó y los totales por estado', async () => {
    const respuesta = await s.aprobador.get(`${RUTA}/reporte`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.totales.map((total: { estado: string }) => total.estado)).toEqual([
      'solicitada',
      'aprobada',
      'rechazada',
      'cancelada',
    ]);
    const aprobadas = respuesta.cuerpo.filas.filter((fila: { estado: string }) => fila.estado === 'aprobada');
    expect(aprobadas.length).toBeGreaterThan(0);
    expect(aprobadas[0]).toMatchObject({
      solicitadaPorNombre: expect.stringContaining('Dueño'),
      aprobadores: [expect.stringContaining('Primer')],
      horasParaResolver: expect.any(Number),
    });
    const totalAprobadas = respuesta.cuerpo.totales.find((total: { estado: string }) => total.estado === 'aprobada');
    expect(totalAprobadas.cantidad).toBe(aprobadas.length);
  });

  it('se filtra, y el Excel pide su propio permiso', async () => {
    const soloAprobadas = await s.aprobador.get(`${RUTA}/reporte?estado=aprobada&tipo=transferencia`);
    const excel = await s.e.propietario.get(`${RUTA}/reporte/exportar?estado=aprobada`);

    expect(
      soloAprobadas.cuerpo.filas.every(
        (fila: { tipo: string; estado: string }) => fila.tipo === 'transferencia' && fila.estado === 'aprobada',
      ),
    ).toBe(true);
    expect(excel.estado).toBe(200);
    expect(String(excel.cabeceras['content-type'])).toContain('spreadsheetml');
    expect((await s.aprobador.get(`${RUTA}/reporte/exportar`)).estado).toBe(403);
  });
});
