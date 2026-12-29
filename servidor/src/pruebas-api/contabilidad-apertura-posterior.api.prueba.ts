/**
 * CT-6, caso b: la contabilidad empieza en una fecha posterior a la de la carga (que ya está cerrada). Las aperturas de
 * los módulos salen de los saldos al día anterior al inicio contable y se arman al iniciar, o después si todavía faltan
 * las cuentas y los enlaces (que solo se crean tras iniciar).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  aperturasDeModulos,
  cargarSaldosIniciales,
  crearCuentasDeApertura,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
  lineasDe,
  RUTA_DE_INICIO,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-api.js';

const entorno = usarEntornoApi();
let e: EmpresaDeApertura;

const posterior = (fecha: string) => iniciarContabilidadDeApertura(e, { caso: 'posterior', fecha });
const vistaPrevia = (fecha: string) => e.propietario.get(`${RUTA_DE_INICIO}/vista-previa-de-aperturas?fecha=${fecha}`);

beforeAll(async () => {
  e = await empresaConModulosDeApertura(entorno, 'ctaperturaposterior');
  await cargarSaldosIniciales(e);
  const cierre = await e.propietario.post(`/api/empresas/${e.empresaId}/carga-inicial/cerrar`, {
    motivo: 'Prueba del caso b',
  });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
});

describe('iniciar en una fecha posterior', () => {
  it('sin cuentas ni enlaces el inicio se guarda, sin aperturas, y las partidas se arman después', async () => {
    const iniciada = await posterior('2026-07-01');

    expect(iniciada.estado, JSON.stringify(iniciada.cuerpo)).toBe(200);
    expect(iniciada.cuerpo.iniciadaEn).toBeNull();
    expect(await aperturasDeModulos(e)).toEqual([]);
  });

  it('la vista previa dice qué armaría cada módulo al día anterior y cómo quedaría la puente', async () => {
    await crearCuentasDeApertura(e);

    const vista = await vistaPrevia('2026-07-01');

    expect(vista.estado, JSON.stringify(vista.cuerpo)).toBe(200);
    expect(vista.cuerpo).toMatchObject({
      fechaDeInicio: '2026-07-01',
      fechaDeCorte: '2026-06-30',
      puente: { deLosModulos: '750.00', delContador: '0.00', diferencia: '-750.00', hayPartidaDelContador: false },
      sinEnlace: [],
    });
    expect(vista.cuerpo.avisoDeResultados).toContain('no trae ventas ni gastos de enero a junio');
    expect(vista.cuerpo.modulos.map((m: { modulo: string; saldoNeto: string }) => [m.modulo, m.saldoNeto])).toEqual([
      ['bancos', '1500.00'],
      ['cuentas-por-pagar', '-750.00'],
    ]);
    expect(await aperturasDeModulos(e)).toEqual([]);
  });

  it('armar las aperturas pone una partida por módulo con la fecha de inicio y deja constancia', async () => {
    const armadas = await e.propietario.post(`${RUTA_DE_INICIO}/aperturas`, null);

    expect(armadas.estado, JSON.stringify(armadas.cuerpo)).toBe(200);
    expect(armadas.cuerpo.iniciadaEn).not.toBeNull();
    const partidas = await aperturasDeModulos(e);
    expect(partidas.map(({ origenModulo }) => origenModulo).sort()).toEqual(['bancos', 'cuentas-por-pagar']);
    const deBancos = partidas.find(({ origenModulo }) => origenModulo === 'bancos')!;
    expect(await lineasDe(e, deBancos.id)).toEqual([
      ['1.2', '1500.00', '0.00'],
      ['1.3', '0.00', '1500.00'],
    ]);
    expect((await e.propietario.get(`/api/contabilidad/partidas/${deBancos.id}`)).cuerpo.fecha).toBe('2026-07-01');
  });

  it('armarlas otra vez se rechaza', async () => {
    const otra = await e.propietario.post(`${RUTA_DE_INICIO}/aperturas`, null);

    expect(otra.estado).toBe(422);
    expect(otra.cuerpo.error.codigo).toBe('aperturas_ya_armadas');
  });

  it('cambiar la fecha del inicio cancela las aperturas armadas y arma otras con la fecha nueva', async () => {
    const cambiada = await posterior('2026-08-01');

    expect(cambiada.estado, JSON.stringify(cambiada.cuerpo)).toBe(200);
    const estados = (await aperturasDeModulos(e)).map(({ estado }) => estado).sort();
    expect(estados).toEqual(['anulada', 'anulada', 'contabilizada', 'contabilizada']);
    const vigente = (await aperturasDeModulos(e)).find(({ estado }) => estado === 'contabilizada')!;
    expect((await e.propietario.get(`/api/contabilidad/partidas/${vigente.id}`)).cuerpo.fecha).toBe('2026-08-01');
  });
});

describe('permisos de la apertura', () => {
  it('ver la vista previa pide inicio.ver y armar las aperturas, inicio.editar', async () => {
    const soloPartidas = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Solo',
      apellidos: 'Partidas',
      permisos: ['contabilidad.partidas.ver', 'contabilidad.inicio.ver'],
    });

    expect((await soloPartidas.get(`${RUTA_DE_INICIO}/vista-previa-de-aperturas?fecha=2026-08-01`)).estado).toBe(200);
    expect((await soloPartidas.post(`${RUTA_DE_INICIO}/aperturas`, null)).estado).toBe(403);
  });
});
