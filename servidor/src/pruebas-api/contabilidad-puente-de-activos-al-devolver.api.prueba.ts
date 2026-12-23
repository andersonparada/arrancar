/**
 * CT-ORI-g: descartar una línea que la apertura ya trae la saca de la puente contra «apertura por regularizar», y
 * devolverla la regresa; lo que se descartó antes de armar no lleva partida. Las pruebas van en orden y comparten la
 * empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  armar,
  comprar,
  descartar,
  devolver,
  DICIEMBRE,
  exigir,
  prepararPuente,
  puente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
let antesDeArmar: string;

const saldos = async () => ({ puente: await puente(p), transitoria: await saldoDeLaCuenta(p.cuentas.transitoria) });

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puentedevolver');
  antesDeArmar = (await comprar(p)).lineaId;
  await descartar(p, antesDeArmar, DICIEMBRE);
  exigir(await armar(p));
  // Las compras registradas antes de iniciar la contabilidad quedan anotadas como anteriores al inicio.
  exigir(await p.e.cuenta.propietario.post('/api/contabilidad/hechos/reprocesar', {}));
});

describe('devolver una línea descartada', () => {
  it('lo descartado antes de armar no lleva partida y al devolverlo vuelve a la puente', async () => {
    expect(await saldos()).toEqual({ puente: 1_000_000, transitoria: 0 });

    exigir(await devolver(p, antesDeArmar));

    expect(await saldos()).toEqual({ puente: 2_000_000, transitoria: -1_000_000 });
  });

  it('lo descartado después de armar sale contra la transitoria y vuelve al devolverlo', async () => {
    await descartar(p, p.lineaPrevia);
    expect(await saldos()).toEqual({ puente: 1_000_000, transitoria: 0 });

    exigir(await devolver(p, p.lineaPrevia));

    expect(await saldos()).toEqual({ puente: 2_000_000, transitoria: -1_000_000 });
  });
});
