/**
 * CT-TER-B: la nota y el cheque de Bancos dicen de quién es el dinero; llega a la línea contable y al auxiliar, se puede
 * indicar después, y lo de la cuenta de retenciones a terceros queda reservado (P-14).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { prepararEscenario } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_PARTIDAS, enlazarRol, prepararEscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';
import type { EscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';
import { conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeHechos;
let cuentaBancariaId = '';
let conceptoId = '';
let cuentaDeAnticipos = '';
let terceroAjeno = '';

const propietario = () => escenario.cuenta.propietario;

async function exitosa(peticion: Promise<{ estado: number; cuerpo: any }>, estado = 200): Promise<any> {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
}

const nota = (cambios: Record<string, unknown> = {}) => ({
  cuentaBancariaId,
  conceptoId,
  tipo: 'credito',
  fecha: '2026-02-10',
  monto: '100.00',
  referencia: 'Boleta',
  beneficiario: null,
  observaciones: null,
  ...cambios,
});

const registrar = (cambios: Record<string, unknown> = {}, usuario: ClienteApi = propietario()) =>
  usuario.post('/api/bancos/notas', nota(cambios));

/** Las líneas de las partidas vigentes o no de un movimiento, en la cuenta que pide tercero. */
async function lineasDe(movimientoId: string) {
  const partidas = await exitosa(
    propietario().get(`${RUTA_DE_PARTIDAS}?origenModulo=bancos.movimientos&origenDocumentoId=${movimientoId}`),
  );
  const fichas = [];
  for (const { id } of partidas.elementos) fichas.push(await exitosa(propietario().get(`${RUTA_DE_PARTIDAS}/${id}`)));
  return fichas;
}

const enAnticipos = (partida: any) => partida.lineas.filter((l: any) => l.cuentaCodigo === '1.5');

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'tercerobancos');
  const crear = (codigo: string, nombre: string, pideTercero: boolean) =>
    exitosa(
      propietario().post('/api/contabilidad/cuentas', {
        codigo,
        nombre,
        esDeDetalle: true,
        naturaleza: 'deudora',
        tipo: 'balance',
        rubro: 'efectivo',
        claseDeFlujo: 'efectivo',
        pideTercero,
      }),
      201,
    );
  const banco = await crear('1.4', 'Banco', false);
  cuentaDeAnticipos = (await crear('1.5', 'Anticipos de clientes', true)).id;
  conceptoId = await conceptoGeneral(propietario());
  cuentaBancariaId = await crearCuentaBancaria(propietario(), 'Cuenta con terceros');
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: cuentaBancariaId, cuentaId: banco.id });
  await enlazarRol(escenario, { rol: 'concepto_bancario', llave: conceptoId, cuentaId: cuentaDeAnticipos });
  terceroAjeno = (await prepararEscenario(entorno, 'tercerosajenos', MODULOS_DE_CUENTAS_POR_PAGAR)).terceroId;
});

describe('registrar una nota diciendo de quién es', () => {
  it('lo guarda, llega a la línea contable del concepto y al auxiliar', async () => {
    const creada = await exitosa(registrar({ terceroId: escenario.terceroId }), 201);
    expect(creada).toMatchObject({ terceroId: escenario.terceroId, terceroNombre: 'Veterinaria El Quiroa' });

    const [partida] = await lineasDe(creada.id);
    expect(enAnticipos(partida)).toEqual([expect.objectContaining({ terceroId: escenario.terceroId })]);
    const auxiliar = await exitosa(
      propietario().get(
        `/api/contabilidad/reportes/auxiliar-por-tercero?desde=2026-02-01&hasta=2026-02-28&cuentaId=${cuentaDeAnticipos}`,
      ),
    );
    expect(auxiliar.terceros).toEqual([expect.objectContaining({ terceroId: escenario.terceroId, haber: '100.00' })]);
  });

  it('el de otra cuenta suscriptora no se encuentra y no guarda nada', async () => {
    const antes = await exitosa(propietario().get('/api/bancos/notas'));

    expect((await registrar({ terceroId: terceroAjeno })).estado).toBe(404);

    expect(await exitosa(propietario().get('/api/bancos/notas'))).toHaveLength(antes.length);
  });

  it('sin terceros.ver no se puede indicar, pero sí registrar sin él', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Cajera',
      apellidos: 'Sin Terceros',
      permisos: ['bancos.notas.ver', 'bancos.notas.crear', 'bancos.notas.editar'],
    });

    expect((await registrar({ terceroId: escenario.terceroId }, usuario)).estado).toBe(403);
    const asignar = await usuario.post('/api/bancos/notas/asignar-tercero', {
      asignaciones: [{ movimientoId: escenario.terceroId, terceroId: escenario.terceroId }],
    });
    expect(asignar.estado).toBe(403);
    await exitosa(registrar({ fecha: '2026-02-11' }, usuario), 201);
  });
});

describe('indicarlo después', () => {
  it('pasa la línea al tercero con la fecha del movimiento y deja rastro', async () => {
    const creada = await exitosa(registrar({ fecha: '2026-02-12', monto: '40.00' }), 201);

    const resultado = await exitosa(
      propietario().post('/api/bancos/notas/asignar-tercero', {
        asignaciones: [{ movimientoId: creada.id, terceroId: escenario.terceroId }],
      }),
    );

    expect(resultado).toEqual({ asignados: 1, sinCambio: 0 });
    const lineas = (await lineasDe(creada.id)).flatMap((partida) => {
      expect(partida.fecha).toBe('2026-02-12');
      return enAnticipos(partida);
    });
    const neto = (terceroId: string | null) =>
      lineas
        .filter((l: any) => l.terceroId === terceroId)
        .reduce((suma: number, l: any) => suma + Number(l.haber) - Number(l.debe), 0);
    expect([neto(null), neto(escenario.terceroId)]).toEqual([0, 40]);
    const [rastro] = await comoPropietario('select accion, motivo from core.auditoria where registro_id = $1', [
      creada.id,
    ]);
    expect(rastro).toMatchObject({
      accion: 'corregir',
      motivo: 'Tercero: de «sin indicar» a «Veterinaria El Quiroa»',
    });
  });

  it('un cheque lo lleva al emitirlo y se le puede quitar', async () => {
    await exitosa(
      propietario().post(`/api/bancos/cuentas-bancarias/${cuentaBancariaId}/chequeras`, {
        serie: null,
        desde: 1,
        hasta: 5,
      }),
      201,
    );
    await exitosa(registrar({ fecha: '2026-02-13', monto: '500.00' }), 201);
    const siguiente = await exitosa(
      propietario().get(`/api/bancos/cuentas-bancarias/${cuentaBancariaId}/siguiente-cheque`),
    );

    const emitido = await exitosa(
      propietario().post(`/api/bancos/cheques/${siguiente.id}/emitir`, {
        fecha: '2026-02-14',
        monto: '30.00',
        beneficiario: 'Juan',
        noNegociable: true,
        conceptoId,
        referencia: null,
        observaciones: null,
        terceroId: escenario.terceroId,
      }),
    );
    expect(emitido.terceroId).toBe(escenario.terceroId);

    const quitado = await exitosa(
      propietario().post('/api/bancos/cheques/asignar-tercero', {
        asignaciones: [{ movimientoId: emitido.id, terceroId: null }],
      }),
    );
    expect(quitado.asignados).toBe(1);
  });

  it('la base no deja tercero en la carga inicial', async () => {
    await expect(
      comoPropietario(
        `update bancos.movimientos set saldo_inicial = true
          where tercero_id is not null`,
        [],
      ),
    ).rejects.toThrow(/movimientos_/);
  });
});

describe('con solicitud de aprobación', () => {
  it('lo pedido lleva de quién es hasta el movimiento aprobado', async () => {
    const aprobaciones = { ...SIN_APROBACIONES, notas_de_debito: true, niveles: NIVELES_DE_PRUEBA };
    await fijarAprobaciones(entorno, escenario.cuenta.empresaId, aprobaciones);
    const aprobador = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Quien',
      apellidos: 'Aprueba',
      permisos: ['bancos.solicitudes.ver', 'bancos.solicitudes.aprobar'],
    });

    const pedida = await exitosa(
      propietario().post('/api/bancos/solicitudes', {
        ...{ tipo: 'nota_de_debito', cuentaBancariaId, conceptoId, fecha: '2026-02-16', monto: '300.00' },
        ...{ beneficiario: 'Banca', referencia: null, observaciones: null, terceroId: escenario.terceroId },
      }),
      201,
    );
    const aprobada = await exitosa(aprobador.post(`/api/bancos/solicitudes/${pedida.id}/aprobar`, {}));

    expect(aprobada).toMatchObject({ estado: 'aprobada', terceroId: escenario.terceroId });
    const movimientos = await exitosa(propietario().get('/api/bancos/notas'));
    const registrada = movimientos.find((m: any) => m.monto === '300.00');
    expect(registrada.terceroId).toBe(escenario.terceroId);
    await fijarAprobaciones(entorno, escenario.cuenta.empresaId, SIN_APROBACIONES);
  });
});

describe('con el mes cerrado', () => {
  it('pasa la línea de tercero con una partida en el primer mes abierto', async () => {
    const creada = await exitosa(registrar({ fecha: '2026-01-10', monto: '25.00' }), 201);
    const cierre = await cerrarMes(propietario(), 1, { motivo: 'Prueba de tercero con el mes cerrado' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    await exitosa(
      propietario().post('/api/bancos/notas/asignar-tercero', {
        asignaciones: [{ movimientoId: creada.id, terceroId: escenario.terceroId }],
      }),
    );

    const partidas = await lineasDe(creada.id);
    expect(partidas).toHaveLength(2);
    const nueva = partidas.find((p: any) => p.fecha !== '2026-01-10');
    expect(nueva.fecha >= '2026-02-01').toBe(true);
    expect(enAnticipos(nueva).map((l: any) => l.terceroId)).toEqual(
      expect.arrayContaining([null, escenario.terceroId]),
    );
  });
});

describe('lo que Contabilidad avisa', () => {
  it('dice qué conceptos piden tercero', async () => {
    const respuesta = await exitosa(propietario().get('/api/bancos/conceptos/que-piden-tercero'));

    expect(respuesta.conceptoIds).toContain(conceptoId);
  });

  it('la revisión del cierre avisa las líneas sin tercero, sin pedir motivo por ellas', async () => {
    const revision = await exitosa(propietario().get('/api/contabilidad/periodos/2026/2/revision'));

    const aviso = revision.hallazgos.find((h: any) => h.codigo === 'lineas_sin_tercero');
    expect(aviso).toMatchObject({ nivel: 'aviso', mensaje: expect.stringContaining('1.5 Anticipos de clientes') });
  });
});

describe('la cuenta de retenciones a terceros (P-14)', () => {
  it('reserva el tercero de la línea y la glosa no lleva el beneficiario', async () => {
    await enlazarRol(escenario, {
      rol: 'retenciones_a_terceros_por_pagar',
      llave: null,
      cuentaId: cuentaDeAnticipos,
    });
    const creada = await exitosa(
      registrar({
        tipo: 'debito',
        fecha: '2026-02-20',
        monto: '10.00',
        beneficiario: 'María Alimentista',
        terceroId: escenario.terceroId,
      }),
      201,
    );

    const [partida] = await lineasDe(creada.id);
    expect(JSON.stringify(partida)).not.toContain('María Alimentista');
    const [linea] = enAnticipos(partida);
    expect(linea.terceroId).toBeNull();
    expect(JSON.stringify(partida)).not.toContain('Veterinaria El Quiroa');
    const [guardada] = await comoPropietario(
      `select permiso_de_lectura from contabilidad.lineas_de_partida
        where tercero_id = $1 and permiso_de_lectura is not null`,
      [escenario.terceroId],
    );
    expect(guardada).toMatchObject({ permiso_de_lectura: 'planilla.embargos.ver' });
  });
});
