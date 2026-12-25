/**
 * CT-ORI-d, prueba 23: la fecha de efecto cuando la empresa y la contabilidad empiezan el mismo día. Las compras de
 * diciembre cuentan desde el inicio de la empresa: entran a la puente por su partida y no además por la apertura, y
 * devolver la descartada no avisa. La compra A lleva su nota de crédito y queda pendiente; la B se descarta antes de
 * cerrar la carga. Las pruebas van en orden y comparten la empresa. Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  carga,
  comprar,
  descartar,
  devolver,
  exigir,
  notaDeCredito,
  prepararPuente,
  puente,
  puenteEnLaPrevia,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { lineasDeAperturaEn } from './soporte/escenario-de-puente-de-inventarios.js';
import { CIERRE_DE_2026 } from './soporte/reloj.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
let descartada: string;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puentedesdecarga', { desdeLaCarga: true });
  const a = await comprar(p);
  await notaDeCredito(p, a.documentoId);
  descartada = (await comprar(p)).lineaId;
  await descartar(p, descartada, CIERRE_DE_2026);
  exigir(await carga(p, 'cerrar'));
});

async function mayor() {
  const { cuentas } = p;
  return {
    puente: await puente(p),
    iva: await saldoDeLaCuenta(cuentas.iva),
    proveedores: await saldoDeLaCuenta(cuentas.proveedores),
  };
}

describe('compras anteriores, con la contabilidad desde el inicio de la empresa', () => {
  it('la puente del mayor las lleva una sola vez y la apertura no trae la línea', async () => {
    // La línea descartada ya salió de la puente a gasto.
    expect(await mayor()).toEqual({ puente: 800_000, iva: 216_000, proveedores: -2_016_000 });
    expect(await lineasDeAperturaEn(p.cuentas.puente)).toBe(0);
    expect(await puenteEnLaPrevia(p)).toBe(0);
  });

  it('devolver la línea descartada la regresa a la puente', async () => {
    const respuesta = await devolver(p, descartada, CIERRE_DE_2026);

    exigir(respuesta);
    expect(await puente(p)).toBe(1_800_000);
    expect(await puenteEnLaPrevia(p)).toBe(0);
  });
});
