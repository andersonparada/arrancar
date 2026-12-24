/**
 * El Haber del costo asignado a un ciclo con PostgreSQL y el camino completo (CU-CT, respuesta del 2026-12-21): un origen
 * real del Libro de compras o de Bancos, la asignación desde Cultivos y el asiento que Contabilidad deja. Cuenta el
 * ejercicio de la fecha de efecto de cada partida, no el de la fecha del evento.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { propietarioDe } from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import {
  armarEscenarioDeCostoAsignado,
  asignar,
  asignarConAvisos,
  enlazarFrijol,
  enlazarSegundoConcepto,
  facturaDe,
  iniciarContabilidadDeCostoAsignado,
  notaDe,
  nuevoCicloDeCosto,
  type EscenarioDeCostoAsignado,
} from './soporte/escenario-de-costo-asignado.js';
import {
  asientoDe,
  cerrarMesesDe2025,
  corregirLaFechaDelMovimiento,
  hechoDe,
  netoDe,
} from './soporte/lecturas-de-costo-asignado.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCostoAsignado;
let anteriorAlInicio: { factura: { lineaId: string }; nota: string };
/** Otros dos orígenes anteriores al inicio, para las pruebas del aviso. */
let paraAvisos: { factura: { lineaId: string }; nota: string };

const propietario = () => propietarioDe(e.base);
const deLinea = (lineaId: string, cicloId: string) =>
  asignar(e, { origen: 'linea_de_compra', origenId: lineaId, cicloId, monto: '1120' });
const deNota = (movimientoId: string, cicloId: string) =>
  asignar(e, { origen: 'movimiento_bancario', origenId: movimientoId, cicloId, monto: '500' });

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeCostoAsignado(entorno, 'costoasignado');
  anteriorAlInicio = { factura: await facturaDe(e, '2025-10-10'), nota: await notaDe(e, '2025-10-12') };
  paraAvisos = { factura: await facturaDe(e, '2025-10-11'), nota: await notaDe(e, '2025-10-13') };
  await iniciarContabilidadDeCostoAsignado(e, { empresa: '2025-10-01', contabilidad: '2025-11-01' });
  const reproceso = await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});
  expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBe(200);
  expect(reproceso.cuerpo.anterioresAlInicio).toBeGreaterThanOrEqual(2);
});

afterAll(() => vi.restoreAllMocks());

describe('el origen y la asignación en el mismo ejercicio (A)', () => {
  it('una línea del Libro de compras: Debe en proceso por todo, Haber al gasto del concepto y al IVA no acreditable', async () => {
    const { lineaId } = await facturaDe(e, '2025-11-10');

    const asignacion = await deLinea(lineaId, await nuevoCicloDeCosto(e));

    expect(await asientoDe(e, asignacion)).toEqual([
      ['1.1', '1120.00', '0.00'],
      ['2.1', '0.00', '1000.00'],
      ['1.5', '0.00', '120.00'],
    ]);
  });

  it('un movimiento de Bancos: el Haber va al concepto bancario', async () => {
    const asignacion = await deNota(await notaDe(e, '2025-11-12'), await nuevoCicloDeCosto(e));

    expect(await asientoDe(e, asignacion)).toEqual([
      ['1.1', '500.00', '0.00'],
      ['2.3', '0.00', '500.00'],
    ]);
  });

  it('otro evento que menciona el mismo uuid en otra llave no cambia el resultado', async () => {
    const { lineaId, documentoId } = await facturaDe(e, '2025-11-11');
    const datos = JSON.stringify({ empresaId: e.base.siembras.cuenta.empresaId, notaAdjunta: documentoId });
    await comoPropietario(
      `insert into core.registro_de_eventos (id, cuenta_id, empresa_id, nombre, version, datos, ocurrido_en)
       values (gen_random_uuid(), $1, $2, 'libro-de-compras.documento_registrado', 1, $3::jsonb, now())`,
      [e.base.siembras.cuenta.cuentaId, e.base.siembras.cuenta.empresaId, datos],
    );

    const asignacion = await deLinea(lineaId, await nuevoCicloDeCosto(e));

    expect(await asientoDe(e, asignacion)).toEqual([
      ['1.1', '1120.00', '0.00'],
      ['2.1', '0.00', '1000.00'],
      ['1.5', '0.00', '120.00'],
    ]);
  });
});

describe('el origen que recogió la apertura (B)', () => {
  it('una línea anterior al inicio va toda a la transitoria, sin gasto negativo ni otros ingresos', async () => {
    const asignacion = await deLinea(anteriorAlInicio.factura.lineaId, await nuevoCicloDeCosto(e));

    expect(await asientoDe(e, asignacion)).toEqual([
      ['1.1', '1120.00', '0.00'],
      ['1.4', '0.00', '1120.00'],
    ]);
  });

  it('un movimiento de Bancos anterior al inicio también va a la transitoria', async () => {
    const asignacion = await deNota(anteriorAlInicio.nota, await nuevoCicloDeCosto(e));

    expect(await asientoDe(e, asignacion)).toEqual([
      ['1.1', '500.00', '0.00'],
      ['1.4', '0.00', '500.00'],
    ]);
  });
});

describe('el aviso de un costo anterior al inicio de la contabilidad', () => {
  const clave = '/api/configuracion/cultivos.asignaciones.avisar_origen_anterior_al_inicio';

  it('sale al asignar un documento anterior al inicio, con el texto fijo, y no con uno posterior', async () => {
    const anterior = await asignarConAvisos(e, {
      ...{ origen: 'linea_de_compra', origenId: paraAvisos.factura.lineaId, monto: '1120' },
      cicloId: await nuevoCicloDeCosto(e),
    });
    const { lineaId } = await facturaDe(e, '2025-11-20');
    const posterior = await asignarConAvisos(e, {
      ...{ origen: 'linea_de_compra', origenId: lineaId, monto: '1120' },
      cicloId: await nuevoCicloDeCosto(e),
    });

    expect(anterior.avisos.map((aviso) => aviso.codigo)).toContain('origen_anterior_al_inicio');
    expect(anterior.avisos.find((aviso) => aviso.codigo === 'origen_anterior_al_inicio')?.mensaje).toMatch(
      /^Este gasto es de antes de que empezara la contabilidad\./,
    );
    expect(posterior.avisos.map((aviso) => aviso.codigo)).not.toContain('origen_anterior_al_inicio');
  });

  it('con la clave apagada para la empresa no sale', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.base.siembras.cuenta.empresaId });
    const apagada = await entorno.soporte.put(clave, { nivel: 'empresa', valor: false });
    expect(apagada.estado, JSON.stringify(apagada.cuerpo)).toBe(204);

    const asignacion = await asignarConAvisos(e, {
      ...{ origen: 'movimiento_bancario', origenId: paraAvisos.nota, monto: '500' },
      cicloId: await nuevoCicloDeCosto(e),
    });

    expect(asignacion.avisos.map((aviso) => aviso.codigo)).not.toContain('origen_anterior_al_inicio');
    await entorno.soporte.delete(`${clave}?nivel=empresa`);
  });
});

describe('el origen que aún no se contabiliza (C)', () => {
  it('la asignación espera sin partida y, al contabilizarse el origen, se contabiliza con su fecha de efecto', async () => {
    const { lineaId } = await facturaDe(e, '2025-11-15', e.segundoConceptoId);
    const asignacion = await deLinea(lineaId, await nuevoCicloDeCosto(e));

    expect(await hechoDe(asignacion)).toMatchObject({ estado: 'con_error', error_codigo: 'origen_por_contabilizar' });
    expect(await asientoDe(e, asignacion)).toEqual([]);

    await enlazarSegundoConcepto(e);
    const reproceso = await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});
    expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBe(200);

    expect(await hechoDe(asignacion)).toMatchObject({ estado: 'contabilizado' });
    expect(await asientoDe(e, asignacion)).toEqual([
      ['1.1', '1120.00', '0.00'],
      ['2.2', '0.00', '1000.00'],
      ['1.5', '0.00', '120.00'],
    ]);
  });
});

describe('el ejercicio es el de la fecha de efecto de cada partida', () => {
  it('un replaneo por una corrección de Bancos (el evento entra al registro) que cambia el ejercicio del origen cambia el Haber', async () => {
    const movimientoId = await notaDe(e, '2026-01-05');
    const asignacion = await deNota(movimientoId, await nuevoCicloDeCosto(e));
    expect(await netoDe(e, asignacion)).toEqual({ '1.1': 50_000, '2.3': -50_000 });

    await corregirLaFechaDelMovimiento(e, { movimientoId, fecha: '2025-12-20' });

    expect(await netoDe(e, asignacion)).toEqual({ '1.1': 50_000, '9.1': -50_000 });
  });

  it('una asignación de diciembre que se contabiliza tras cerrar diciembre, con origen de diciembre, va a otros ingresos', async () => {
    const { lineaId } = await facturaDe(e, '2025-12-05');
    const asignacion = await deLinea(lineaId, await nuevoCicloDeCosto(e, 'frijol'));
    expect(await hechoDe(asignacion)).toMatchObject({ estado: 'con_error', error_codigo: 'falta_enlace' });

    await cerrarMesesDe2025(e, 11, 12);
    await enlazarFrijol(e);

    expect(await netoDe(e, asignacion)).toEqual({ '1.1': 112_000, '9.1': -112_000 });
  });

  it('un origen de diciembre contabilizado en enero (diciembre cerrado), asignado en enero, va al gasto del concepto', async () => {
    const { lineaId } = await facturaDe(e, '2025-12-20');

    const asignacion = await deLinea(lineaId, await nuevoCicloDeCosto(e));

    expect(await asientoDe(e, asignacion)).toEqual([
      ['1.1', '1120.00', '0.00'],
      ['2.1', '0.00', '1000.00'],
      ['1.5', '0.00', '120.00'],
    ]);
  });
});

describe('CT-ORI-m, H8: con el enlace del gasto cambiado después de la compra', () => {
  it('el costo asignado sale de la cuenta que recibió la compra', async () => {
    const { lineaId } = await facturaDe(e, haceDias(3));
    const nueva = await crearCuentaDeDetalle(propietario(), { codigo: '2.9', nombre: 'Gasto nuevo', resultados: true });
    const enlace = { llave: e.base.documentos.conceptoId, cuentaId: nueva };
    const cambiado = await propietario().put('/api/contabilidad/enlaces/gasto_por_concepto', enlace);
    expect(cambiado.estado, JSON.stringify(cambiado.cuerpo)).toBe(200);

    const asignacion = await deLinea(lineaId, await nuevoCicloDeCosto(e));

    expect(await asientoDe(e, asignacion)).toContainEqual(['2.1', '0.00', '1000.00']);
    expect(await saldoDeLaCuenta(nueva)).toBe(0);
  });
});
