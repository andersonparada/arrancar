import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  CAJAS,
  MOVIMIENTOS,
  TURNOS,
  armarEscenarioDeCaja,
  autorizarAnulacionDeArqueo,
  cajaConTurno,
  ingresar,
  type EscenarioDeCaja,
  ARQUEOS,
} from './soporte/escenario-de-caja.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCaja;

const billetes = (...lineas: [string, number][]) =>
  lineas.map(([denominacion, cantidad]) => ({ denominacion, cantidad }));
const CIENTO_CINCUENTA = billetes(['100.00', 1], ['50.00', 1]);

const arquear = (turnoId: string, cuerpo: Record<string, unknown> = {}) =>
  e.ana.post(`${TURNOS}/${turnoId}/arqueos`, { clase: 'de_cierre', conteo: CIENTO_CINCUENTA, ...cuerpo });
const cerrar = (turnoId: string) => e.ana.post(`${TURNOS}/${turnoId}/cerrar`);
const reabrir = (turnoId: string, motivo = 'Faltó registrar una venta') =>
  e.encargado.post(`${TURNOS}/${turnoId}/reabrir`, { motivo });

/** Una caja de Ana con su turno abierto: fondo de Q100 y un ingreso de Q50 (Q150 esperados). */
async function turnoConIngreso(nombre: string) {
  const caja = await cajaConTurno(e.ana, nombre);
  await ingresar(e, e.ana, { turnoId: caja.turnoId, monto: '50.00' });
  return caja;
}

const auditoriaDe = (recurso: string, registroId: string) =>
  comoPropietario<{ accion: string; motivo: string | null; anterior: Record<string, unknown> }>(
    `select accion, motivo, anterior from core.auditoria where empresa_id = $1 and recurso = $2 and registro_id = $3 order by creado_en`,
    [e.cuenta.empresaId, recurso, registroId],
  );

beforeAll(async () => {
  e = await armarEscenarioDeCaja(entorno, 'Cierre de caja', 'propietariocierre');
});

describe('arqueo y cierre del turno', () => {
  it('el servidor recalcula lo contado y lo esperado, y el arqueo cuadra', async () => {
    const { turnoId } = await turnoConIngreso('Caja que cuadra');

    const arqueo = await arquear(turnoId);

    expect(arqueo.estado).toBe(201);
    expect(arqueo.cuerpo).toMatchObject({
      efectivoContado: '150.00',
      efectivoEsperado: '150.00',
      diferencia: '0.00',
      eraCiego: false,
      estado: 'vigente',
    });
  });

  it('cerrar exige el arqueo de cierre, y con él deja la foto de los totales y la auditoría', async () => {
    const { turnoId } = await turnoConIngreso('Caja que cierra');
    expect((await cerrar(turnoId)).cuerpo.error.codigo).toBe('turno_con_arqueo_pendiente');
    await arquear(turnoId, { clase: 'parcial' });
    expect((await cerrar(turnoId)).cuerpo.error.codigo).toBe('turno_con_arqueo_pendiente');
    await arquear(turnoId);

    const cierre = await cerrar(turnoId);

    expect(cierre.cuerpo).toMatchObject({ estado: 'cerrado', cerradoEn: expect.any(String) });
    const resumen = await e.ana.get(`${TURNOS}/${turnoId}/resumen`);
    expect(resumen.cuerpo.cierre).toMatchObject({
      fondoInicial: '100.00',
      efectivoContado: '150.00',
      diferencia: '0.00',
    });
    expect(await auditoriaDe('cuentas-por-cobrar.turnos', turnoId)).toEqual([
      expect.objectContaining({ accion: 'cerrar', anterior: expect.objectContaining({ efectivoEsperado: '150.00' }) }),
    ]);
  });

  it('después del cierre el turno no recibe movimientos ni arqueos, ni se cierra otra vez', async () => {
    const { turnoId } = await turnoConIngreso('Caja cerrada');
    await arquear(turnoId);
    await cerrar(turnoId);

    expect((await ingresar(e, e.ana, { turnoId })).cuerpo.error.codigo).toBe('turno_no_abierto');
    expect((await arquear(turnoId, { clase: 'parcial' })).cuerpo.error.codigo).toBe('turno_no_abierto');
    expect((await cerrar(turnoId)).cuerpo.error.codigo).toBe('turno_no_abierto');
  });

  it('un faltante exige motivo; con él se registra y queda la diferencia', async () => {
    const { turnoId } = await turnoConIngreso('Caja con faltante');
    const faltante = { conteo: billetes(['100.00', 1], ['20.00', 1]) };

    const sin = await arquear(turnoId, faltante);
    const con = await arquear(turnoId, { ...faltante, motivoDeDiferencia: 'Cambio mal dado' });

    expect(sin.estado).toBe(400);
    expect(sin.cuerpo.error.codigo).toBe('motivo_de_diferencia_obligatorio');
    expect(con.cuerpo).toMatchObject({ diferencia: '-30.00', motivoDeDiferencia: 'Cambio mal dado' });
  });

  it('rechaza una denominación que no existe', async () => {
    const { turnoId } = await turnoConIngreso('Caja con billete falso');

    const respuesta = await arquear(turnoId, { conteo: billetes(['3.00', 1]) });

    expect(respuesta.cuerpo.error.codigo).toBe('conteo_invalido');
  });

  it('si el turno cambia después del arqueo de cierre, no se cierra: hay que contar otra vez', async () => {
    const { turnoId } = await turnoConIngreso('Caja que cambió');
    await arquear(turnoId);
    await ingresar(e, e.ana, { turnoId, monto: '1.00' });

    const cierre = await cerrar(turnoId);

    expect(cierre.cuerpo.error.codigo).toBe('arqueo_desactualizado');
  });

  it('un cierre y un movimiento a la vez nunca dejan algo en un turno ya cerrado', async () => {
    const { turnoId } = await turnoConIngreso('Caja en carrera');
    await arquear(turnoId);

    const [cierre, ingreso] = await Promise.all([cerrar(turnoId), ingresar(e, e.ana, { turnoId, monto: '1.00' })]);

    expect([cierre.estado, ingreso.estado]).not.toEqual([200, 201]);
    const movimientos = await e.ana.get(`${MOVIMIENTOS}?turnoId=${turnoId}`);
    const cerrado = (await e.ana.get(`${TURNOS}/${turnoId}`)).cuerpo.estado === 'cerrado';
    if (cerrado) expect(movimientos.cuerpo).toHaveLength(1);
  });
});

describe('reabrir el último turno', () => {
  it('reabre con motivo, anula el arqueo de cierre y deja todo en la auditoría', async () => {
    const { turnoId } = await turnoConIngreso('Caja que se reabre');
    const arqueoId = (await arquear(turnoId)).cuerpo.id as string;
    await cerrar(turnoId);

    const sinPermiso = await e.ana.post(`${TURNOS}/${turnoId}/reabrir`, { motivo: 'x' });
    const reabierto = await reabrir(turnoId);

    expect(sinPermiso.estado).toBe(403);
    expect(reabierto.cuerpo).toMatchObject({ estado: 'abierto', cerradoEn: null });
    expect((await e.ana.get(`/api/cuentas-por-cobrar/arqueos/${arqueoId}`)).cuerpo.estado).toBe('anulada');
    expect(await auditoriaDe('cuentas-por-cobrar.turnos', turnoId)).toEqual([
      expect.objectContaining({ accion: 'cerrar' }),
      expect.objectContaining({ accion: 'reabrir', motivo: 'Faltó registrar una venta' }),
    ]);
    expect((await auditoriaDe('cuentas-por-cobrar.arqueos', arqueoId))[0]).toMatchObject({ accion: 'anular' });
    expect((await ingresar(e, e.ana, { turnoId })).estado).toBe(201);
    expect((await reabrir(turnoId)).cuerpo.error.codigo).toBe('turno_no_esta_cerrado');
  });

  it('solo se reabre el último turno de la caja y siempre con motivo', async () => {
    const { cajaId, turnoId } = await turnoConIngreso('Caja con dos turnos');
    await arquear(turnoId);
    await cerrar(turnoId);
    await e.ana.post(TURNOS, { cajaId, fondoInicial: '0.00' });

    const respuesta = await reabrir(turnoId);

    expect(respuesta.cuerpo.error.codigo).toBe('solo_se_reabre_el_ultimo_turno');
    expect((await e.encargado.post(`${TURNOS}/${turnoId}/reabrir`, { motivo: ' ' })).estado).toBe(400);
  });
});

describe('arqueo ciego (se oculta en la API, no solo en la pantalla)', () => {
  it('con dos personas en la caja, quien no tiene `ver-esperado` no recibe esperado ni diferencias', async () => {
    const { cajaId, turnoId } = await turnoConIngreso('Caja de dos');
    const beto = (await e.beto.get('/api/sesion')).cuerpo.usuario.id as string;
    await e.cuenta.propietario.put(`${CAJAS}/accesos/${beto}`, { cajaIds: [cajaId] });

    const arqueo = await arquear(turnoId, {
      conteo: billetes(['100.00', 1], ['20.00', 1]),
      motivoDeDiferencia: 'Faltan Q30',
    });

    expect(arqueo.cuerpo).toMatchObject({
      eraCiego: true,
      efectivoContado: '120.00',
      efectivoEsperado: null,
      diferencia: null,
      chequesEsperados: null,
      diferenciaDeCheques: null,
    });
    const resumen = await e.ana.get(`${TURNOS}/${turnoId}/resumen`);
    expect(resumen.cuerpo).toMatchObject({ oculto: true, efectivoEsperado: null, partidas: null, cierre: null });
    const lista = await e.ana.get(`/api/cuentas-por-cobrar/arqueos?turnoId=${turnoId}`);
    expect(JSON.stringify(lista.cuerpo)).not.toContain('150.00');

    const supervisor = await e.encargado.get(`/api/cuentas-por-cobrar/arqueos/${arqueo.cuerpo.id}`);
    expect(supervisor.cuerpo).toMatchObject({ efectivoEsperado: '150.00', diferencia: '-30.00' });
    expect((await e.encargado.get(`${TURNOS}/${turnoId}/resumen`)).cuerpo.efectivoEsperado).toBe('150.00');
  });

  it('el arqueo ciego responde igual cuadre o no, para no poder probar conteos hasta cuadrar', async () => {
    const { cajaId, turnoId } = await turnoConIngreso('Caja ciega sin motivo');
    const beto = (await e.beto.get('/api/sesion')).cuerpo.usuario.id as string;
    await e.cuenta.propietario.put(`${CAJAS}/accesos/${beto}`, { cajaIds: [cajaId] });

    const sinCuadrar = await arquear(turnoId, { clase: 'parcial', conteo: billetes(['100.00', 1]) });
    const cuadrando = await arquear(turnoId, { clase: 'parcial' });

    expect(sinCuadrar.estado).toBe(201);
    expect(cuadrando.estado).toBe(201);
    expect(Object.keys(sinCuadrar.cuerpo)).toEqual(Object.keys(cuadrando.cuerpo));
    expect(sinCuadrar.cuerpo).toMatchObject({ diferencia: null, efectivoEsperado: null, motivoDeDiferencia: null });
    const supervisor = await e.encargado.get(`/api/cuentas-por-cobrar/arqueos/${sinCuadrar.cuerpo.id}`);
    expect(supervisor.cuerpo).toMatchObject({ diferencia: '-50.00' });
  });

  it('a ciegas no salen los medios esperados y no declarados, que dirían que faltó contar algo', async () => {
    const { cajaId, turnoId } = await turnoConIngreso('Caja ciega con tarjeta');
    const beto = (await e.beto.get('/api/sesion')).cuerpo.usuario.id as string;
    await e.cuenta.propietario.put(`${CAJAS}/accesos/${beto}`, { cajaIds: [cajaId] });
    // La caja no admite ingresos con tarjeta por la API: se siembra uno como el que dejaría un cobro.
    await comoPropietario(
      `insert into cuentas_por_cobrar.movimientos_de_caja
         (empresa_id, turno_id, caja_id, numero, anio_de_numero, tipo, confirmacion, medio_id, monto, concepto_id)
       values ($1, $2, $3, 900, 0, 'ingreso', 'no_aplica', $4, 25, $5)`,
      [e.cuenta.empresaId, turnoId, cajaId, e.tarjeta, e.conceptoDeIngreso],
    );
    const medios = (arqueo: { otrosMedios: { medioId: string }[] }) => arqueo.otrosMedios;

    const alta = await arquear(turnoId, { clase: 'parcial' });
    const lista = await e.ana.get(`${ARQUEOS}?turnoId=${turnoId}`);
    const ficha = await e.ana.get(`${ARQUEOS}/${alta.cuerpo.id}`);
    const delEncargado = await e.encargado.get(`${ARQUEOS}/${alta.cuerpo.id}`);

    expect([medios(alta.cuerpo), medios(lista.cuerpo[0]), medios(ficha.cuerpo)]).toEqual([[], [], []]);
    expect(medios(delEncargado.cuerpo)).toMatchObject([{ medioId: e.tarjeta, esperado: '25.00', sinDeclarar: true }]);
  });
});

describe('anular un arqueo', () => {
  it('lo anula quien tiene el permiso con la autorización de otra persona, queda auditado y se puede contar de nuevo', async () => {
    const { cajaId, turnoId } = await turnoConIngreso('Caja que cuenta dos veces');
    const arqueoId = (await arquear(turnoId)).cuerpo.id as string;
    const anular = (cliente: ClienteApi, autorizacionId: string | null) =>
      cliente.post(`/api/cuentas-por-cobrar/arqueos/${arqueoId}/anular`, { motivo: 'Conté mal', autorizacionId });
    expect((await arquear(turnoId)).cuerpo.error.codigo).toBe('arqueo_de_cierre_repetido');
    expect((await anular(e.ana, null)).estado).toBe(403);
    expect((await anular(e.encargado, null)).cuerpo.error.codigo).toBe('autorizacion_requerida');

    const autorizacion = await autorizarAnulacionDeArqueo(e, {
      solicitante: e.encargado,
      cajaId,
      arqueoId,
      autorizador: e.cuenta.usuario,
    });
    expect((await anular(e.encargado, autorizacion)).estado).toBe(204);

    expect((await auditoriaDe('cuentas-por-cobrar.arqueos', arqueoId))[0]).toMatchObject({
      accion: 'anular',
      motivo: 'Conté mal',
    });
    expect((await anular(e.encargado, autorizacion)).cuerpo.error.codigo).toBe('arqueo_ya_anulado');
    expect((await arquear(turnoId)).estado).toBe(201);
  });
});

describe('quien opera la caja y cómo se nombra a las personas', () => {
  it('soporte también lee los medios y conceptos de la caja', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });

    const respuesta = await entorno.soporte.get('/api/cuentas-por-cobrar/caja/catalogos');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });

  const CATALOGOS = '/api/cuentas-por-cobrar/caja/catalogos';

  it('trae medios y conceptos a quien mueve dinero aunque no tenga el permiso de ver cada catálogo', async () => {
    const respuesta = await e.ana.get(CATALOGOS);

    expect((await e.ana.get('/api/cuentas-por-cobrar/conceptos-de-caja')).estado).toBe(403);
    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.medios.map((m: { id: string }) => m.id)).toContain(e.efectivo);
    expect(respuesta.cuerpo.conceptos.map((c: { id: string }) => c.id)).toContain(e.conceptoDeIngreso);
  });

  it('quien no mueve dinero ni cuenta no los recibe', async () => {
    const mira = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Mira',
      apellidos: 'Caja',
      permisos: ['cuentas-por-cobrar.turnos.ver'],
    });

    expect((await mira.get(CATALOGOS)).estado).toBe(403);
  });

  it('turno, movimiento y arqueo dicen el nombre de la persona, no su usuario ni su id', async () => {
    const { turnoId } = await turnoConIngreso('Caja con nombres');

    const turno = await e.ana.get(`${TURNOS}/${turnoId}`);
    const movimientos = await e.ana.get(`${MOVIMIENTOS}?turnoId=${turnoId}`);
    const arqueo = await arquear(turnoId);

    expect(turno.cuerpo.responsable).toBe('Ana Caja');
    expect(movimientos.cuerpo[0].creadoPorNombre).toBe('Ana Caja');
    expect(arqueo.cuerpo.arqueadoPorNombre).toBe('Ana Caja');
  });
});
