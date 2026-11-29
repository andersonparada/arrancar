/**
 * AP-4: la bandeja de cheques de apertura anulados: listar pendientes, reconocer la deuda (cargo fuera del libro, naturaleza,
 * aviso de NIT nulo desde Q30,000, evento), deshacerla y los permisos.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import {
  cargoEnBase,
  chequeAnulado,
  deshacer,
  FECHA_DEL_INVERSO,
  listar,
  reconocer,
  RUTA_DE_LA_BANDEJA,
} from './soporte/cuentas-por-pagar-cheques-anulados.js';
import { INICIO } from './soporte/cuentas-por-pagar-cheques-de-apertura.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, nitValido, registrarProveedor } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let soloVe: ClienteApi;
const eventos: Array<Record<string, any>> = [];
const deshechos: Array<Record<string, any>> = [];

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpbandejareconocer');
  const fijada = await e
    .propietario()
    .put(`/api/empresas/${e.mundo.escenario.cuenta.empresaId}/carga-inicial`, { fechaDeInicio: INICIO });
  expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(200);
  busEventos.suscribir('cuentas-por-pagar.cheque_de_apertura_anulado_decidido', async (datos) => {
    eventos.push(datos as unknown as Record<string, any>);
  });
  busEventos.suscribir('cuentas-por-pagar.cheque_de_apertura_anulado_deshecho', async (datos) => {
    deshechos.push(datos as unknown as Record<string, any>);
  });
  soloVe = await crearUsuarioConPermisos(entorno, e.mundo.escenario.cuenta, {
    nombres: 'Solo ve',
    apellidos: 'Bandeja anulados',
    permisos: ['cuentas-por-pagar.cheques-de-apertura-anulados.ver'],
  });
});

afterAll(() => {
  eventos.length = 0;
  deshechos.length = 0;
});

const cuerpoDeReconocer = async (cambios: Record<string, unknown> = {}) => ({
  proveedorId: (await e.mundo.unProveedor()).proveedorId,
  naturaleza: 'proveedor',
  ...cambios,
});

describe('la lista de la bandeja', () => {
  it('trae el cheque anulado con su inverso y sale al decidirlo', async () => {
    const { movimientoId, numeroDeCheque } = await chequeAnulado(e, '250.00');

    const pendiente = (await listar(e, 'pendientes')).pendientes.find((c) => c.movimientoId === movimientoId);

    expect(pendiente).toMatchObject({
      numeroDeCheque: `Cheque ${numeroDeCheque}`,
      monto: '250.00',
      beneficiario: 'Proveedor Uno',
      fechaDelInverso: FECHA_DEL_INVERSO,
      pagosQueLoRefieren: [],
    });
    await reconocer(e, movimientoId, await cuerpoDeReconocer());
    expect((await listar(e, 'pendientes')).pendientes.some((c) => c.movimientoId === movimientoId)).toBe(false);
    expect((await listar(e, 'decididos')).decididas.some((d) => d.cheque.movimientoId === movimientoId)).toBe(true);
  });

  it('un movimiento que no es cheque anulado no existe para la bandeja', async () => {
    const respuesta = await reconocer(e, crypto.randomUUID(), await cuerpoDeReconocer());

    expect(respuesta.estado).toBe(404);
  });
});

describe('reconocer la deuda', () => {
  it('crea el cargo fuera del libro con la fecha del inverso, guarda la naturaleza y publica el evento', async () => {
    const { movimientoId, numeroDeCheque } = await chequeAnulado(e, '640.50');
    const cuerpo = await cuerpoDeReconocer({ naturaleza: 'socio', observaciones: 'Anticipo del socio' });

    const respuesta = await reconocer(e, movimientoId, cuerpo);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      decision: 'reconocida',
      naturaleza: 'socio',
      fecha: FECHA_DEL_INVERSO,
      estado: 'vigente',
      motivo: 'Anticipo del socio',
      avisos: [],
    });
    expect(await cargoEnBase(respuesta.cuerpo.documentoId)).toMatchObject({
      origen: 'cheque_de_apertura_anulado',
      documento_id: null,
      total: '640.50',
      retenciones: '0.00',
      estado: 'registrado',
      vencimiento: FECHA_DEL_INVERSO,
      fecha_emision: FECHA_DEL_INVERSO,
      numero: `Cheque ${numeroDeCheque} de apertura`,
      tipo: 'factura',
    });
    expect(eventos.find((ev) => ev.movimientoId === movimientoId)).toMatchObject({
      decision: 'reconocida',
      naturaleza: 'socio',
      montoCentavos: 64050,
      documentoId: respuesta.cuerpo.documentoId,
      proveedorId: cuerpo.proveedorId,
    });
  });

  it('pide la naturaleza y no deja decidir dos veces el mismo cheque', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const sinNaturaleza = await reconocer(e, movimientoId, { proveedorId: (await e.mundo.unProveedor()).proveedorId });
    expect(sinNaturaleza.estado).toBe(400);

    expect((await reconocer(e, movimientoId, await cuerpoDeReconocer())).estado).toBe(201);
    const otra = await reconocer(e, movimientoId, await cuerpoDeReconocer());

    expect(otra.estado).toBe(409);
    expect(otra.cuerpo.error.codigo).toBe('cheque_de_apertura_ya_decidido');
  });

  it('avisa del NIT nulo desde Q30,000 y no con NIT ni con menos', async () => {
    const sinNit = await cuerpoDeReconocer();
    const { proveedorId: conNit } = await registrarProveedor(e.mundo.escenario.cuenta, 'Con NIT S.A.', {
      nit: nitValido('5800001'),
    });

    const grande = await chequeAnulado(e, '30000.00');
    const aviso = await reconocer(e, grande.movimientoId, sinNit);
    const conNitRespuesta = await reconocer(e, (await chequeAnulado(e, '30000.00')).movimientoId, {
      ...sinNit,
      proveedorId: conNit,
    });
    const chico = await reconocer(e, (await chequeAnulado(e, '29999.99')).movimientoId, await cuerpoDeReconocer());

    expect(aviso.cuerpo.avisos).toHaveLength(1);
    expect(aviso.cuerpo.avisos[0]).toContain('NIT');
    expect(conNitRespuesta.cuerpo.avisos).toEqual([]);
    const { proveedorId: consumidorFinal } = await registrarProveedor(e.mundo.escenario.cuenta, 'Consumidor Final', {
      nit: 'CF',
    });
    const conCf = await reconocer(e, (await chequeAnulado(e, '30000.00')).movimientoId, {
      ...sinNit,
      proveedorId: consumidorFinal,
    });
    expect(conCf.cuerpo.avisos).toHaveLength(1);
    expect(chico.cuerpo.avisos).toEqual([]);
  });

  it('rechaza un proveedor que no existe y una nota de crédito como documento original', async () => {
    const { movimientoId } = await chequeAnulado(e);

    const sinProveedor = await reconocer(
      e,
      movimientoId,
      await cuerpoDeReconocer({ proveedorId: crypto.randomUUID() }),
    );
    const nota = await reconocer(e, movimientoId, await cuerpoDeReconocer({ tipo: 'nota_de_credito' }));

    expect(sinProveedor.estado).toBe(400);
    expect(nota.estado).toBe(400);
  });
});

describe('deshacer una deuda reconocida', () => {
  it('anula el cargo, deja la auditoría y el cheque vuelve a pendientes', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const reconocida = await reconocer(e, movimientoId, await cuerpoDeReconocer());

    const respuesta = await deshacer(e, movimientoId, 'Era otra deuda');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
    expect((await cargoEnBase(reconocida.cuerpo.documentoId)).estado).toBe('anulado');
    expect((await listar(e, 'pendientes')).pendientes.some((c) => c.movimientoId === movimientoId)).toBe(true);
    expect(await auditoriaDe(reconocida.cuerpo.id)).toEqual([
      { accion: 'anular', recurso: 'cuentas-por-pagar.cheques-de-apertura-anulados', motivo: 'Era otra deuda' },
    ]);
    expect(deshechos.find((ev) => ev.movimientoId === movimientoId)).toMatchObject({ motivo: 'Era otra deuda' });
    const otra = await reconocer(e, movimientoId, await cuerpoDeReconocer());
    expect(otra.estado, 'se puede volver a decidir').toBe(201);
  });

  it('no se deshace si el cargo ya está en una contraseña', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const proveedor = await e.mundo.unProveedor();
    const reconocida = await reconocer(e, movimientoId, {
      proveedorId: proveedor.proveedorId,
      naturaleza: 'proveedor',
    });
    await e.autorizar(reconocida.cuerpo.documentoId, { yaCompletado: true });
    await e.contrasena(proveedor, [reconocida.cuerpo.documentoId]);

    const respuesta = await deshacer(e, movimientoId);

    expect(respuesta.estado).toBe(422);
    expect((await cargoEnBase(reconocida.cuerpo.documentoId)).estado).toBe('autorizado');
    const [fila] = await consultar<{ n: string }>(
      `select count(*)::text as n from cuentas_por_pagar.cheques_de_apertura_anulados where id = $1 and estado = 'vigente'`,
      [reconocida.cuerpo.id],
    );
    expect(fila?.n).toBe('1');
  });

  it('un cheque sin decisión no se deshace', async () => {
    const { movimientoId } = await chequeAnulado(e);

    expect((await deshacer(e, movimientoId)).estado).toBe(404);
  });
});

describe('permisos', () => {
  it('quien solo ve la bandeja no decide ni lista los pagos sustitutos', async () => {
    const { movimientoId } = await chequeAnulado(e);

    expect((await soloVe.get(`${RUTA_DE_LA_BANDEJA}?estado=pendientes`)).estado).toBe(200);
    expect(
      (await soloVe.post(`${RUTA_DE_LA_BANDEJA}/${movimientoId}/reconocer`, await cuerpoDeReconocer())).estado,
    ).toBe(403);
    expect((await soloVe.post(`${RUTA_DE_LA_BANDEJA}/${movimientoId}/deshacer`, { motivo: 'x' })).estado).toBe(403);
    expect((await soloVe.get(`${RUTA_DE_LA_BANDEJA}/${movimientoId}/pagos-sustitutos`)).estado).toBe(403);
  });
});
