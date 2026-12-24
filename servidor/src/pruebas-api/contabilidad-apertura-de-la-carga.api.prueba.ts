/**
 * CT-6: la apertura contable al cerrar y reabrir la carga inicial (caso a). Bancos y Cuentas por pagar responden sus
 * saldos al día anterior al inicio; Contabilidad arma una partida de apertura por módulo contra la puente y revisa que la
 * partida del contador la deje en cero.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  aperturasDeModulos,
  cargarSaldosIniciales,
  crearCuentasDeApertura,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
  lineasDe,
  RUTA_DE_INICIO,
  RUTA_DE_PARTIDAS,
  type CuentasDeApertura,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-api.js';

const entorno = usarEntornoApi();
let e: EmpresaDeApertura;
let cuentas: CuentasDeApertura;

/** Bancos pide motivo por el saldo de los libros anteriores que la prueba no carga. */
const MOTIVO = 'Prueba de la apertura contable';
const rutaDeLaCarga = (parte: string) => `/api/empresas/${e.empresaId}/carga-inicial/${parte}`;
const revision = async () => {
  const respuesta = await e.propietario.get(rutaDeLaCarga('revision-de-cierre'));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const modulos = respuesta.cuerpo.modulos as Array<{
    nombreDelModulo: string;
    hallazgos: Array<{ codigo: string; nivel: string }>;
    cifras: Array<{ clave: string; valor: string }>;
  }>;
  return modulos.find(({ nombreDelModulo }) => nombreDelModulo === 'Contabilidad')!;
};
const cifra = (modulo: { cifras: Array<{ clave: string; valor: string }> }, clave: string) =>
  modulo.cifras.find((c) => c.clave === clave)?.valor;

/** El contador escribe su apertura: lleva a la puente lo que los módulos sacaron (Q750.00) y el resto a capital. */
const partidaDelContador = (monto = '750.00') => ({
  tipo: 'apertura',
  fecha: '2026-01-01',
  glosa: 'Balance de apertura',
  lineas: [
    { cuentaId: cuentas.puente, debe: monto, haber: '0' },
    { cuentaId: cuentas.capital, debe: '0', haber: monto },
  ],
});

beforeAll(async () => {
  e = await empresaConModulosDeApertura(entorno, 'ctaperturacarga');
  expect((await iniciarContabilidadDeApertura(e)).estado).toBe(200);
  cuentas = await crearCuentasDeApertura(e);
  await cargarSaldosIniciales(e);
});

describe('revisar antes de cerrar la carga', () => {
  it('sin la partida del contador la puente quedaría con los saldos de los módulos: pide motivo y avisa', async () => {
    const contabilidad = await revision();

    expect(contabilidad.hallazgos.map(({ codigo, nivel }) => [codigo, nivel])).toEqual([
      ['puente_de_apertura_no_cuadra', 'pide_motivo'],
      ['sin_partida_de_apertura', 'aviso'],
    ]);
    expect(cifra(contabilidad, 'saldos_de_los_modulos')).toBe('750.00');
    expect(cifra(contabilidad, 'saldo_de_bancos')).toBe('1500.00');
    expect(cifra(contabilidad, 'saldo_de_cuentas-por-pagar')).toBe('-750.00');
    expect(cifra(contabilidad, 'diferencia_en_la_puente')).toBe('-750.00');
  });

  it('con la partida del contador en borrador y cuadrada ya no hay hallazgos', async () => {
    const creada = await e.propietario.post(RUTA_DE_PARTIDAS, partidaDelContador());
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);

    const contabilidad = await revision();

    expect(contabilidad.hallazgos).toEqual([]);
    expect(cifra(contabilidad, 'diferencia_en_la_puente')).toBe('0.00');
    expect(await aperturasDeModulos(e)).toEqual([]);
  });
});

describe('cerrar la carga', () => {
  it('arma una partida de apertura contabilizada por módulo, contra la puente', async () => {
    const cierre = await e.propietario.post(rutaDeLaCarga('cerrar'), { motivo: MOTIVO });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    const partidas = await aperturasDeModulos(e);
    expect(partidas.map(({ origenModulo, estado }) => [origenModulo, estado]).sort()).toEqual([
      ['bancos', 'contabilizada'],
      ['cuentas-por-pagar', 'contabilizada'],
    ]);
    const deBancos = partidas.find(({ origenModulo }) => origenModulo === 'bancos')!;
    const dePagar = partidas.find(({ origenModulo }) => origenModulo === 'cuentas-por-pagar')!;
    expect(await lineasDe(e, deBancos.id)).toEqual([
      ['1.2', '1500.00', '0.00'],
      ['1.3', '0.00', '1500.00'],
    ]);
    expect(await lineasDe(e, dePagar.id)).toEqual([
      ['1.3', '750.00', '0.00'], // el Debe primero (4O7)
      ['1.1', '0.00', '700.00'],
      ['1.4', '0.00', '50.00'],
    ]);
  });

  it('la partida de Bancos lleva la cuenta bancaria y la de proveedores, el tercero', async () => {
    const lineas = await comoPropietario<{ cuenta_bancaria_id: string | null; tercero_id: string | null }>(
      `select l.cuenta_bancaria_id, l.tercero_id from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id
        where p.empresa_id = $1 and p.tipo = 'apertura' and p.origen_modulo is not null
          and (l.cuenta_bancaria_id is not null or l.tercero_id is not null)`,
      [e.empresaId],
    );

    expect(lineas.map((l) => l.cuenta_bancaria_id).filter(Boolean)).toEqual([e.pagos.cuentaBancariaId]);
    expect(lineas.map((l) => l.tercero_id).filter(Boolean)).toEqual([e.escenario.terceroId]);
  });

  it('deja constancia en el inicio y el balance cuadra: la puente suma cero', async () => {
    const inicio = (await e.propietario.get(RUTA_DE_INICIO)).cuerpo;
    const [suma] = await comoPropietario<{ saldo: string }>(
      `select coalesce(sum(l.debe - l.haber), 0)::text as saldo from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id and p.estado <> 'anulada'
        where p.empresa_id = $1 and l.cuenta_id = $2`,
      [e.empresaId, cuentas.puente],
    );

    expect(inicio.iniciadaEn).not.toBeNull();
    expect(suma?.saldo).toBe('0.00');
  });

  it('las aperturas de los módulos no se anulan ni se reversan a mano', async () => {
    const [apertura] = await aperturasDeModulos(e);

    const anulada = await e.propietario.post(`${RUTA_DE_PARTIDAS}/${apertura!.id}/anular`, { motivo: 'Probando' });

    expect(anulada.estado).toBe(422);
    expect(anulada.cuerpo.error.codigo).toBe('apertura_de_modulo_no_se_cambia_a_mano');
  });
});

describe('reabrir la carga', () => {
  it('cancela las aperturas, deja el rastro de cada anulación y deja el inicio por armar', async () => {
    const reabierta = await e.propietario.post(rutaDeLaCarga('reabrir'), { motivo: 'Corregir un saldo' });
    expect(reabierta.estado, JSON.stringify(reabierta.cuerpo)).toBe(200);

    const partidas = await aperturasDeModulos(e);
    const auditadas = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where recurso = 'contabilidad.partidas' and accion = 'anular' and empresa_id = $1`,
      [e.empresaId],
    );
    expect(partidas.map(({ estado }) => estado)).toEqual(['anulada', 'anulada']);
    expect(auditadas).toHaveLength(2);
    expect(auditadas[0]!.motivo).toContain('reabrió la carga inicial');
    expect((await e.propietario.get(RUTA_DE_INICIO)).cuerpo.iniciadaEn).toBeNull();
  });

  it('al cerrar otra vez se arman de nuevo', async () => {
    const cierre = await e.propietario.post(rutaDeLaCarga('cerrar'), { motivo: MOTIVO });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    const vigentes = (await aperturasDeModulos(e)).filter(({ estado }) => estado === 'contabilizada');
    expect(vigentes).toHaveLength(2);
    expect((await e.propietario.get(RUTA_DE_INICIO)).cuerpo.iniciadaEn).not.toBeNull();
  });
});
