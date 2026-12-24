/**
 * El beneficiario de un embargo es una lectura reservada en Contabilidad (PL-CT, P-14): quien no tiene
 * `planilla.embargos.ver` ve una referencia fija por orden en vez del tercero, la descripción «Retención judicial» sin
 * expediente y los totales completos, en la partida, el auxiliar, el mayor y la auditoría.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { planillaAprobada } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const EXPEDIENTE = 'C-9988-2026';
let contabilidad: ContabilidadDePlanilla;
let juzgado: string;
let planillaId: string;
let sinPermiso: ClienteApi;
let conPermiso: ClienteApi;

const LECTURA = ['contabilidad.partidas.ver', 'contabilidad.reportes.ver', 'planilla.montos.ver'];

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  contabilidad = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Embargos reservados',
    usuario: 'embargosreservados',
  });
  const { cuenta, escenario, aprobador } = contabilidad;
  juzgado = await crearTerceroDePrueba(cuenta.propietario, 'Juzgado Secreto de Familia');
  await crearDescuento(
    cuenta.propietario,
    embargoDe(escenario, { beneficiarioTerceroId: juzgado, expediente: EXPEDIENTE, cuota: '20.00' }),
  );
  planillaId = (await planillaAprobada(cuenta, { escenario, semana: 0, aprobador })).planillaId;
  sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Lector',
    apellidos: 'Sin embargos',
    permisos: LECTURA,
  });
  conPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Auditor',
    apellidos: 'Con embargos',
    permisos: [...LECTURA, 'planilla.embargos.ver'],
  });
});

const lineaDeLaRetencion = async (lector: ClienteApi) => {
  const [partida] = await comoPropietario<{ id: string }>(
    `select id from contabilidad.partidas where origen_modulo = 'planilla.planillas' and origen_documento_id = $1`,
    [planillaId],
  );
  const ficha = await lector.get(`/api/contabilidad/partidas/${partida!.id}`);
  expect(ficha.estado, JSON.stringify(ficha.cuerpo)).toBe(200);
  const lineas = ficha.cuerpo.lineas as {
    cuentaId: string;
    terceroId: string | null;
    terceroNombre: string | null;
    descripcion: string | null;
  }[];
  return lineas.find(({ cuentaId }) => cuentaId === contabilidad.cuentas.retenciones)!;
};

const auxiliarDe = (lector: ClienteApi, filtro = '') =>
  lector.get(
    `/api/contabilidad/reportes/auxiliar-por-tercero?cuentaId=${contabilidad.cuentas.retenciones}&desde=2026-01-01&hasta=2026-12-31${filtro}`,
  );

describe('la partida de la planilla', () => {
  it('sin el permiso oculta el tercero y el expediente; con él lo muestra', async () => {
    const oculta = await lineaDeLaRetencion(sinPermiso);
    const abierta = await lineaDeLaRetencion(conPermiso);

    expect(oculta).toMatchObject({ terceroId: null, terceroNombre: null, descripcion: 'Retención judicial' });
    expect(abierta).toMatchObject({
      terceroId: juzgado,
      terceroNombre: 'Juzgado Secreto de Familia',
      descripcion: 'Retención judicial',
    });
    expect(JSON.stringify(oculta)).not.toContain(EXPEDIENTE);
  });

  it('el total de la cuenta de retenciones no cambia: es el mismo para todos', async () => {
    expect(await saldoDeLaCuenta(contabilidad.cuentas.retenciones)).toBe(-2_000);
  });
});

describe('el auxiliar por tercero', () => {
  it('sin el permiso muestra el beneficiario reservado con su referencia y el total completo', async () => {
    const respuesta = await auxiliarDe(sinPermiso);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const [renglon, ...otros] = respuesta.cuerpo.terceros;
    expect(otros).toEqual([]);
    expect(renglon.nombre).toMatch(/^Beneficiario de embargo \(reservado\) EMB-[0-9A-F]{8}$/);
    expect(renglon.saldoFinal).toBe('-20.00');
    expect(respuesta.cuerpo.saldoFinal).toBe('-20.00');
    const texto = JSON.stringify(respuesta.cuerpo);
    expect(texto).not.toContain('Juzgado Secreto');
    expect(texto).not.toContain(juzgado);
    expect(texto).not.toContain(EXPEDIENTE);
  });

  it('con el permiso muestra al juzgado', async () => {
    const respuesta = await auxiliarDe(conPermiso);

    expect(respuesta.cuerpo.terceros.map(({ nombre }: { nombre: string }) => nombre)).toEqual([
      'Juzgado Secreto de Familia',
    ]);
  });

  it('buscar por el tercero no encuentra sus líneas reservadas sin el permiso, aunque sea también proveedor', async () => {
    const sin = await auxiliarDe(sinPermiso, `&terceroId=${juzgado}`);
    const con = await auxiliarDe(conPermiso, `&terceroId=${juzgado}`);

    expect(sin.cuerpo.terceros).toEqual([]);
    expect(con.cuerpo.terceros).toHaveLength(1);
  });
});

describe('el auxiliar y el Mayor con una línea reservada (CT-TER-A)', () => {
  it('el embargo no sale como «sin tercero» y el total cuadra con el Mayor para los dos usuarios', async () => {
    for (const lector of [sinPermiso, conPermiso]) {
      const { cuerpo } = await auxiliarDe(lector);
      expect(cuerpo).toMatchObject({ sinTercero: null, saldoFinal: '-20.00', saldoDelMayor: '-20.00' });
    }
    const buscado = await auxiliarDe(sinPermiso, `&terceroId=${juzgado}`);
    expect(buscado.cuerpo).toMatchObject({ terceros: [], sinTercero: null });
  });
});

describe('el mayor y el diario', () => {
  it('no llevan el beneficiario ni el expediente para quien no tiene el permiso', async () => {
    const mayor = await sinPermiso.get(
      `/api/contabilidad/reportes/mayor?cuentaId=${contabilidad.cuentas.retenciones}&desde=2026-01-01&hasta=2026-12-31`,
    );
    const diario = await sinPermiso.get('/api/contabilidad/reportes/diario?desde=2026-01-01&hasta=2026-12-31');

    for (const respuesta of [mayor, diario]) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      const texto = JSON.stringify(respuesta.cuerpo);
      expect(texto).toContain('Retención judicial');
      expect(texto).not.toContain(juzgado);
      expect(texto).not.toContain(EXPEDIENTE);
    }
  });
});

describe('la auditoría de la partida', () => {
  it('anular la planilla cancela la partida y su rastro no guarda al beneficiario', async () => {
    const [partida] = await comoPropietario<{ id: string }>(
      `select id from contabilidad.partidas where origen_modulo = 'planilla.planillas' and origen_documento_id = $1`,
      [planillaId],
    );

    const anulada = await contabilidad.cuenta.propietario.post(`/api/planilla/planillas/${planillaId}/anular`, {
      motivo: 'Error de captura',
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const rastro = await comoPropietario<{ anterior: string }>(
      `select anterior::text as anterior from core.auditoria where registro_id = $1 and recurso = 'contabilidad.partidas'`,
      [partida!.id],
    );
    expect(rastro.length).toBeGreaterThan(0);
    for (const { anterior } of rastro) {
      expect(anterior).not.toContain(juzgado);
      expect(anterior).not.toContain('Juzgado Secreto');
    }
  });
});
