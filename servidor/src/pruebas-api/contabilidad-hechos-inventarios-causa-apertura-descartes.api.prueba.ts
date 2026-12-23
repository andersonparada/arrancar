/**
 * Los descartes antes y después de armar la apertura, con la contabilidad iniciada meses después que la empresa (INV-5d,
 * pruebas 18, 46 y 48): cada paso se mide por separado en el mayor. Con la base real.
 */
import { describe, expect, it } from 'vitest';
import { cambioDe, descartar, devolver } from './soporte/escenario-de-causa-del-descarte.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { enElInstante } from './soporte/escenario-de-puente-de-activos.js';
import {
  cerrarLaCarga,
  comprarAntesDelInicio,
  lineasDeAperturaEn,
} from './soporte/escenario-de-puente-de-inventarios.js';
import type { EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
const CONTADA = 'saldos_iniciales';

const prepararAMitadDeAno = (usuario: string, antesDeIniciar: (e: EscenarioDeRecepciones) => Promise<void>) =>
  prepararHechosDeInventarios(entorno, usuario, {
    inicio: { fecha: '2026-07-01', caso: 'posterior' },
    antesDeIniciar,
  });

/** Enlaza la puente de apertura a su propia cuenta (distinta de la transitoria), arma la apertura y reprocesa. */
async function armarLaApertura(h: EscenarioDeHechosDeInventarios): Promise<string> {
  const puenteDeApertura = await crearCuentaDeDetalle(h.propietario, { codigo: '1.8', nombre: 'Puente de apertura' });
  const enlace = await enlazar(h.propietario, 'puente_de_apertura', { cuentaId: puenteDeApertura });
  expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  const armada = await h.propietario.post('/api/contabilidad/inicio/aperturas', null);
  expect(armada.estado, JSON.stringify(armada.cuerpo)).toBe(200);
  await h.propietario.post('/api/contabilidad/hechos/reprocesar', {});
  return puenteDeApertura;
}

async function partidaManual(h: EscenarioDeHechosDeInventarios, debeEn: string, haberEn: string) {
  const creada = await h.propietario.post('/api/contabilidad/partidas', {
    ...{ tipo: 'diario', fecha: '2026-12-01', glosa: 'Saldar la apertura por regularizar' },
    lineas: [
      { cuentaId: debeEn, debe: '1000.00', haber: '0' },
      { cuentaId: haberEn, debe: '0', haber: '1000.00' },
    ],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const hecha = await h.propietario.post(`/api/contabilidad/partidas/${creada.cuerpo.id}/contabilizar`, {});
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
}

describe('una línea descartada antes de armar la apertura y otra después', () => {
  it('la apertura trae solo la segunda; devolver la primera abona la transitoria', async () => {
    let primera = '';
    let segunda = '';
    const h = await prepararAMitadDeAno('causadosdescartes', async (e) => {
      ({ lineaId: primera } = await comprarAntesDelInicio(e));
      ({ lineaId: segunda } = await comprarAntesDelInicio(e));
      const antes = { propietario: e.cuenta.propietario } as EscenarioDeHechosDeInventarios;
      await enElInstante('2026-06-15T18:00:00Z', () => descartar(antes, primera, CONTADA));
      await cerrarLaCarga(e);
    });

    expect(await cambioDe(h, () => armarLaApertura(h))).toEqual([100_000, 0, 0, 0]);
    const enJulio = <T>(hacer: () => Promise<T>) => enElInstante('2026-07-15T18:00:00Z', hacer);
    expect(await cambioDe(h, () => enJulio(() => devolver(h, primera)))).toEqual([100_000, -100_000, 0, 0]);
    expect(await h.saldo('puente')).toBe(200_000);
    expect(await cambioDe(h, () => enJulio(() => descartar(h, segunda, CONTADA)))).toEqual([-100_000, 100_000, 0, 0]);

    expect([await h.saldo('puente'), await h.saldo('apertura')]).toEqual([100_000, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('contabilidad iniciada con fecha atrasada', () => {
  it('descartada antes de armar la apertura, esta la trae y no se cuenta dos veces; saldarla deja todo en cero', async () => {
    let lineaId = '';
    const h = await prepararAMitadDeAno('causaatrasada', async (e) => {
      ({ lineaId } = await comprarAntesDelInicio(e));
      await cerrarLaCarga(e);
    });

    await descartar(h, lineaId, CONTADA);
    const puenteDeApertura = await armarLaApertura(h);

    expect(await lineasDeAperturaEn(h.cuentas.puente)).toBe(1);
    expect([await h.saldo('puente'), await h.saldo('apertura')]).toEqual([0, 100_000]);
    expect(await saldoDeLaCuenta(puenteDeApertura)).toBe(-100_000);
    await partidaManual(h, puenteDeApertura, h.cuentas.apertura);
    expect([await h.saldo('apertura'), await saldoDeLaCuenta(puenteDeApertura)]).toEqual([0, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });
});
