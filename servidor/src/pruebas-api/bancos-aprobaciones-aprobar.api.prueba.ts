/**
 * AB-3: aprobar con ejecución (`POST /bancos/solicitudes/:id/aprobar`): crea el cheque, la nota o la transferencia con
 * los casos de uso de siempre; autoaprobación, superacceso, dos aprobadores, sobregiro y concurrencia.
 * Una sola empresa para todo el archivo (el inicio de sesión se limita a diez por minuto).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  HOY,
  RUTA,
  cuerpos,
  idDe,
  permitirSobregiro,
  prepararResolucion,
  solicitar,
  type EscenarioDeResolucion,
} from './soporte/resolver-solicitudes.js';

const entorno = usarEntornoApi();
let s: EscenarioDeResolucion;

beforeAll(async () => {
  s = await prepararResolucion(entorno, 'abaprobar');
});

const movimientoDe = async (id: string) => {
  const [fila] = await comoPropietario<{ fecha: string; tipo: string; numero_de_cheque: number | null }>(
    `select m.fecha::text, m.tipo, ch.numero as numero_de_cheque
       from bancos.movimientos m left join bancos.cheques ch on ch.movimiento_id = m.id where m.id = $1`,
    [id],
  );
  return fila!;
};

const totalDeMovimientosDe = async (beneficiario: string) => {
  const [fila] = await comoPropietario<{ total: string }>(
    'select count(*)::text as total from bancos.movimientos where beneficiario = $1',
    [beneficiario],
  );
  return fila!.total;
};

describe('aprobar lo que se pidió', () => {
  it('un cheque aprobado se emite con el siguiente número y a la fecha de hoy', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Cheque feliz' }));
    const antes = await s.aprobador.get(`${RUTA}/${id}`);
    expect(antes.cuerpo).toMatchObject({ puedeAprobar: true, puedeRechazar: true, puedeCancelar: false });

    const respuesta = await s.aprobador.post(`${RUTA}/${id}/aprobar`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'aprobada', resueltaPor: await idDe(s.aprobador) });
    expect(respuesta.cuerpo.aprobaciones).toHaveLength(1);
    const cheque = await movimientoDe(respuesta.cuerpo.movimientoId);
    expect(cheque).toEqual({ fecha: HOY, tipo: 'cheque', numero_de_cheque: 1 });
  });

  it('quien pidió el pago ve «cancelar» y no «aprobar»', async () => {
    const id = await solicitar(s, cuerpos(s).nota({ monto: '250.00', beneficiario: 'Nota sin aprobar' }));

    const ficha = await s.e.propietario.get(`${RUTA}/${id}`);

    expect(ficha.cuerpo).toMatchObject({ puedeAprobar: false, puedeCancelar: true, puedeRegistrarReferencia: false });
  });

  it('una nota de débito aprobada se registra con su beneficiario, su concepto y la fecha de hoy', async () => {
    const pedido = cuerpos(s).nota({ monto: '250.00', beneficiario: 'Banca feliz', referencia: 'PEDIDA' });
    const id = await solicitar(s, pedido);

    const respuesta = await s.aprobador.post(`${RUTA}/${id}/aprobar`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const [nota] = await comoPropietario(
      'select beneficiario, fecha::text, referencia, concepto_id from bancos.movimientos where id = $1',
      [respuesta.cuerpo.movimientoId],
    );
    expect(nota).toEqual({
      beneficiario: 'Banca feliz',
      fecha: HOY,
      referencia: 'PEDIDA',
      concepto_id: s.e.conceptoId,
    });
  });

  it('una transferencia aprobada crea la transferencia y sus dos notas', async () => {
    const id = await solicitar(s, cuerpos(s).transferencia({ monto: '250.00' }));

    const respuesta = await s.aprobador.post(`${RUTA}/${id}/aprobar`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'aprobada', movimientoId: null });
    const notas = await comoPropietario(
      'select tipo from bancos.movimientos where transferencia_id = $1 order by tipo',
      [respuesta.cuerpo.transferenciaId],
    );
    expect(notas).toEqual([{ tipo: 'credito' }, { tipo: 'debito' }]);
  });

  it('un cheque posfechado conserva su fecha futura al aprobarse', async () => {
    const pedido = cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Posfechado', fecha: '2099-03-01' });
    const id = await solicitar(s, pedido);

    const respuesta = await s.aprobador.post(`${RUTA}/${id}/aprobar`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect((await movimientoDe(respuesta.cuerpo.movimientoId)).fecha).toBe('2099-03-01');
  });
});

describe('dos aprobadores', () => {
  it('el mismo dos veces falla; con el segundo se ejecuta; lo resuelto ya no se aprueba', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '1000.00', beneficiario: 'Pago grande' }));
    expect((await s.e.propietario.get(`${RUTA}/${id}`)).cuerpo.aprobacionesRequeridas).toBe(2);

    const primera = await s.aprobador.post(`${RUTA}/${id}/aprobar`);
    const repetida = await s.aprobador.post(`${RUTA}/${id}/aprobar`);
    expect(await totalDeMovimientosDe('Pago grande')).toBe('0');
    const segunda = await s.otroAprobador.post(`${RUTA}/${id}/aprobar`);
    const tardia = await s.otroAprobador.post(`${RUTA}/${id}/aprobar`);

    expect(primera.cuerpo).toMatchObject({ estado: 'solicitada', movimientoId: null, puedeAprobar: false });
    expect(repetida.estado).toBe(409);
    expect(repetida.cuerpo.error.codigo).toBe('ya_aprobada');
    expect(segunda.estado, JSON.stringify(segunda.cuerpo)).toBe(200);
    expect(segunda.cuerpo.aprobaciones).toHaveLength(2);
    expect(segunda.cuerpo).toMatchObject({ estado: 'aprobada', resueltaPor: await idDe(s.otroAprobador) });
    expect(await totalDeMovimientosDe('Pago grande')).toBe('1');
    expect(tardia.estado).toBe(409);
    expect(tardia.cuerpo.error.codigo).toBe('solicitud_ya_resuelta');
  });
});

describe('reglas de quien aprueba y concurrencia', () => {
  it('quien pidió el pago no lo aprueba, aunque tenga todos los permisos', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Auto' }));

    const respuesta = await s.e.propietario.post(`${RUTA}/${id}/aprobar`);

    expect(respuesta.estado).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('aprobador_es_el_solicitante');
  });

  it('soporte entra a la empresa pero no aprueba', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Soporte' }));
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: s.e.cuenta.empresaId });

    const respuesta = await entorno.soporte.post(`${RUTA}/${id}/aprobar`);

    expect(respuesta.estado).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('superacceso_no_aprueba');
  });

  it('sin el permiso de aprobar no se aprueba ni se rechaza', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Sin permiso' }));
    const soloVer = await crearUsuarioConPermisos(entorno, s.e.cuenta, {
      nombres: 'Solo',
      apellidos: 'Ve solicitudes abaprobar',
      permisos: ['bancos.solicitudes.ver'],
    });

    expect((await soloVer.post(`${RUTA}/${id}/aprobar`)).estado).toBe(403);
    expect((await soloVer.post(`${RUTA}/${id}/rechazar`, { motivo: 'No' })).estado).toBe(403);
    expect((await soloVer.get(`${RUTA}/${id}`)).cuerpo).toMatchObject({ puedeAprobar: false, puedeRechazar: false });
  });

  it('dos aprobadores a la vez: uno aprueba y el otro ve «ya resuelta»', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Carrera' }));

    const [uno, otro] = await Promise.all([
      s.aprobador.post(`${RUTA}/${id}/aprobar`),
      s.otroAprobador.post(`${RUTA}/${id}/aprobar`),
    ]);

    expect([uno.estado, otro.estado].sort()).toEqual([200, 409]);
    const perdedor = uno.estado === 409 ? uno : otro;
    expect(perdedor.cuerpo.error.codigo).toBe('solicitud_ya_resuelta');
    expect(await totalDeMovimientosDe('Carrera')).toBe('1');
  });
});

describe('la ejecución falla y se deshace todo', () => {
  it('sin fondos la segunda aprobación se rechaza, no queda su aprobación y el cheque sigue disponible', async () => {
    await permitirSobregiro(entorno, s.e.cuenta.empresaId, false);
    const [siguiente] = await comoPropietario<{ numero: number }>(
      `select min(numero) as numero from bancos.cheques where chequera_id = $1 and estado = 'disponible'`,
      [s.e.chequeraId],
    );
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '90000.00', beneficiario: 'Sin fondos' }));
    await s.aprobador.post(`${RUTA}/${id}/aprobar`);

    const fallida = await s.otroAprobador.post(`${RUTA}/${id}/aprobar`);
    await permitirSobregiro(entorno, s.e.cuenta.empresaId, true);

    expect(fallida.estado).toBe(422);
    expect(fallida.cuerpo.error.codigo).toBe('saldo_insuficiente');
    const ficha = await s.aprobador.get(`${RUTA}/${id}`);
    expect(ficha.cuerpo).toMatchObject({ estado: 'solicitada', movimientoId: null });
    expect(ficha.cuerpo.aprobaciones).toHaveLength(1);
    const [cheque] = await comoPropietario<{ estado: string }>(
      'select estado from bancos.cheques where chequera_id = $1 and numero = $2',
      [s.e.chequeraId, siguiente!.numero],
    );
    expect(cheque!.estado).toBe('disponible');
    expect(await totalDeMovimientosDe('Sin fondos')).toBe('0');
  });
});
