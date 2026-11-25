/**
 * AB-3: rechazar y cancelar (con su auditoría `anular`), la bandeja y la ficha, el aviso de que no hay quien apruebe
 * (A-9) y el aislamiento por empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCheques } from './soporte/escenario-de-impresion-de-cheques.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';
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
  s = await prepararResolucion(entorno, 'abcerrar');
});

describe('rechazar', () => {
  it('con el motivo: queda «rechazada», se audita como «anular» y ya no se aprueba', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Rechazo' }));

    const sinMotivo = await s.aprobador.post(`${RUTA}/${id}/rechazar`, { motivo: '  ' });
    const rechazada = await s.aprobador.post(`${RUTA}/${id}/rechazar`, { motivo: 'El proveedor no existe' });
    const tarde = await s.otroAprobador.post(`${RUTA}/${id}/aprobar`);

    expect(sinMotivo.estado).toBe(400);
    expect(rechazada.estado, JSON.stringify(rechazada.cuerpo)).toBe(200);
    expect(rechazada.cuerpo).toMatchObject({
      estado: 'rechazada',
      motivo: 'El proveedor no existe',
      movimientoId: null,
    });
    expect(await auditoriaDe(id)).toEqual([
      { accion: 'anular', motivo: 'El proveedor no existe', recurso: 'bancos.solicitudes' },
    ]);
    expect(tarde.estado).toBe(409);
  });

  it('un aprobador puede rechazar aunque otro ya haya aprobado (de dos niveles)', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '1500.00', beneficiario: 'Rechazo tras aprobar' }));
    await s.aprobador.post(`${RUTA}/${id}/aprobar`);

    const rechazada = await s.otroAprobador.post(`${RUTA}/${id}/rechazar`, { motivo: 'Demasiado' });

    expect(rechazada.cuerpo).toMatchObject({ estado: 'rechazada' });
    expect(rechazada.cuerpo.aprobaciones).toHaveLength(1);
  });
});

describe('cancelar', () => {
  it('solo quien pidió el pago, con su motivo; queda auditado y ya no se aprueba', async () => {
    const id = await solicitar(s, cuerpos(s).nota({ monto: '250.00', beneficiario: 'Cancelada' }));

    const ajeno = await s.aprobador.post(`${RUTA}/${id}/cancelar`, { motivo: 'No es mía' });
    const sinMotivo = await s.e.propietario.post(`${RUTA}/${id}/cancelar`, { motivo: '' });
    const cancelada = await s.e.propietario.post(`${RUTA}/${id}/cancelar`, { motivo: 'Me equivoqué de monto' });
    const repetida = await s.e.propietario.post(`${RUTA}/${id}/cancelar`, { motivo: 'Otra vez' });
    const tarde = await s.aprobador.post(`${RUTA}/${id}/aprobar`);

    expect(ajeno.estado).toBe(403);
    expect(ajeno.cuerpo.error.codigo).toBe('solo_el_solicitante_cancela');
    expect(sinMotivo.estado).toBe(400);
    expect(cancelada.estado, JSON.stringify(cancelada.cuerpo)).toBe(200);
    expect(cancelada.cuerpo).toMatchObject({ estado: 'cancelada', motivo: 'Me equivoqué de monto' });
    expect(await auditoriaDe(id)).toEqual([
      { accion: 'anular', motivo: 'Me equivoqué de monto', recurso: 'bancos.solicitudes' },
    ]);
    expect(repetida.estado).toBe(409);
    expect(tarde.estado).toBe(409);
  });

  it('el permiso de la acción sigue haciendo falta para cancelar', async () => {
    const soloNotas = await crearUsuarioConPermisos(entorno, s.e.cuenta, {
      nombres: 'Solo',
      apellidos: 'Notas abcerrar',
      permisos: ['bancos.notas.crear'],
    });
    const creada = await soloNotas.post(RUTA, cuerpos(s).cheque());

    expect(creada.estado).toBe(403);
  });
});

describe('la bandeja y la ficha', () => {
  it('filtra por estado y por quién la pidió, y trae la historia y los nombres', async () => {
    const id = await solicitar(s, cuerpos(s).transferencia({ monto: '300.00' }));
    await s.aprobador.post(`${RUTA}/${id}/aprobar`);

    const aprobadas = await s.aprobador.get(`${RUTA}?estado=aprobada&tipo=transferencia`);
    const mias = await s.aprobador.get(`${RUTA}?soloMias=true`);
    const delPropietario = await s.e.propietario.get(`${RUTA}?soloMias=true&estado=aprobada`);

    expect(aprobadas.estado, JSON.stringify(aprobadas.cuerpo)).toBe(200);
    expect(aprobadas.cuerpo).toMatchObject({ pagina: 1, porPagina: 50 });
    const ficha = aprobadas.cuerpo.solicitudes.find((solicitud: { id: string }) => solicitud.id === id);
    expect(ficha).toMatchObject({
      estado: 'aprobada',
      solicitadaPorNombre: expect.stringContaining('Dueño'),
      cuentaDestinoNombre: expect.stringContaining('Destino'),
      puedeRegistrarReferencia: false,
    });
    expect(ficha.aprobaciones).toHaveLength(1);
    expect(mias.cuerpo.solicitudes).toEqual([]);
    expect(delPropietario.cuerpo.solicitudes.map((solicitud: { id: string }) => solicitud.id)).toContain(id);
  });

  it('sin «ver solicitudes» no se ve la bandeja ni la ficha', async () => {
    const sinVer = await crearUsuarioConPermisos(entorno, s.e.cuenta, {
      nombres: 'Sin',
      apellidos: 'Ver abcerrar',
      permisos: ['bancos.cheques.ver'],
    });
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Sin ver' }));

    expect((await sinVer.get(RUTA)).estado).toBe(403);
    expect((await sinVer.get(`${RUTA}/${id}`)).estado).toBe(403);
  });

  it('una solicitud de otra empresa no existe: ni se ve ni se aprueba ni se rechaza', async () => {
    const ajena = await darDeAltaCuenta(entorno, {
      nombre: 'Ajena abcerrar',
      usuario: 'ajenaabcerrar',
      modulos: ['bancos'],
    });
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'De otra empresa' }));

    expect((await ajena.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect((await ajena.propietario.post(`${RUTA}/${id}/aprobar`)).estado).toBe(404);
    expect((await ajena.propietario.post(`${RUTA}/${id}/rechazar`, { motivo: 'No' })).estado).toBe(404);
    expect((await ajena.propietario.get(RUTA)).cuerpo.solicitudes).toEqual([]);
  });
});

describe('aviso de que no hay quien apruebe (A-9)', () => {
  it('avisa, sin bloquear, cuando faltan aprobadores distintos del solicitante; con uno que alcanza, no', async () => {
    const e = await EscenarioDeCheques.preparar(entorno, 'abnueve');
    await fijarAprobaciones(entorno, e.cuenta.empresaId, {
      ...SIN_APROBACIONES,
      cheques: true,
      niveles: [{ desde: '100.00', aprobadores: 2 }],
    });
    const pedido = (beneficiario: string) => ({
      tipo: 'cheque',
      chequeraId: e.chequeraId,
      conceptoId: e.conceptoId,
      fecha: '2026-02-03',
      monto: '300.00',
      referencia: null,
      observaciones: null,
      beneficiario,
    });

    const sinNadie = await e.propietario.post(RUTA, pedido('Sin aprobadores'));
    await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Unico',
      apellidos: 'Aprobador abnueve',
      permisos: ['bancos.solicitudes.aprobar'],
    });
    const conUno = await e.propietario.post(RUTA, pedido('Con un aprobador'));

    expect(sinNadie.estado, JSON.stringify(sinNadie.cuerpo)).toBe(201);
    expect(sinNadie.cuerpo.avisos).toEqual([
      {
        codigo: 'aprobadores_insuficientes',
        mensaje: expect.stringContaining('2 aprobadores distintos de usted y en la empresa no hay ninguno'),
      },
    ]);
    expect(conUno.cuerpo.avisos).toEqual([
      { codigo: 'aprobadores_insuficientes', mensaje: expect.stringContaining('solo hay 1') },
    ]);
  });

  it('el superacceso no cuenta como aprobador disponible', async () => {
    const e = await EscenarioDeCheques.preparar(entorno, 'abnuevesoporte');
    await fijarAprobaciones(entorno, e.cuenta.empresaId, { ...SIN_APROBACIONES, cheques: true });

    const creada = await e.propietario.post(RUTA, {
      tipo: 'cheque',
      chequeraId: e.chequeraId,
      conceptoId: e.conceptoId,
      fecha: '2026-02-03',
      monto: '300.00',
      referencia: null,
      observaciones: null,
      beneficiario: 'Soporte no cuenta',
    });

    expect(creada.cuerpo.avisos).toHaveLength(1);
  });
});
