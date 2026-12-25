/**
 * AF-3d con Contabilidad: la compra anterior al inicio, capitalizada desde la bandeja, deja la puente en cero, antes y
 * después de la fecha de inicio, con la carga abierta y cerrada. La empresa y la contabilidad empiezan el mismo día. Las
 * pruebas van en orden y comparten la empresa. Con la base real.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { capitalizar } from './soporte/escenario-de-bandeja-de-activos.js';
import {
  cambioDeLaPuente,
  capitalizarLinea,
  carga,
  comprar,
  DICIEMBRE,
  exigir,
  notaDeCredito,
  prepararPuente,
  puente,
  puenteEnLaPrevia,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puenteanterior', { desdeLaCarga: true });
});

afterAll(() => vi.restoreAllMocks());

describe('con la carga abierta', () => {
  it('capitalizada antes de la fecha de inicio, la apertura acredita la puente que cargó la compra', async () => {
    const { lineaId } = await comprar(p);

    await capitalizarLinea(p, { lineaId, monto: '10000.00', instante: DICIEMBRE });

    expect(await puente(p)).toBe(1_000_000);
    expect(await puenteEnLaPrevia(p)).toBe(-1_000_000);
  });

  it('capitalizada en varias unidades, con su nota de crédito, no mueve la puente', async () => {
    const cambio = await cambioDeLaPuente(p, async () => {
      const factura = await comprar(p);
      const nota = await notaDeCredito(p, factura.documentoId);
      const [primera] = [factura.lineaId];
      const creado = await capitalizar(p.e, [
        {
          lineaId: primera,
          monto: '10000.00',
          activoNuevo: { descripcion: 'Bombas', claseId: p.e.claseVehiculosId, unidades: 2 },
        },
      ]);
      exigir(creado, 201);
      const aplicada = await capitalizar(p.e, [
        { lineaId: nota, monto: '-2000.00', altaConjuntaId: creado.cuerpo.altaConjuntaIds[0] },
      ]);
      exigir(aplicada, 201);
    });

    expect(cambio).toBe(0);
  });

  it('al cerrar la carga la puente queda en cero', async () => {
    exigir(await carga(p, 'cerrar'));

    expect(await puente(p)).toBe(0);
  });
});

describe('con la carga cerrada', () => {
  relojDeLaAplicacionEn();

  it('capitalizar en un activo y en un bien de control deja la puente en cero', async () => {
    const enActivo = (await comprar(p)).lineaId;
    const enControl = (await comprar(p)).lineaId;
    expect(await puente(p)).toBe(2_000_000);

    await capitalizarLinea(p, { lineaId: enActivo, monto: '10000.00' });
    await capitalizarLinea(p, { lineaId: enControl, monto: '10000.00', tipoDeRegistro: 'bien_de_control' });

    expect(await puente(p)).toBe(0);
    expect(await saldoDeLaCuenta(p.cuentas.gasto)).toBe(1_000_000);
    const [control] = await comoPropietario<{ uso: string }>(
      `select fecha_de_inicio_de_uso::text as uso from activos_fijos.activos
        where empresa_id = $1 and tipo_de_registro = 'bien_de_control'`,
      [p.e.cuenta.empresaId],
    );
    expect(control?.uso).toBe('2026-01-01');
  });
});
