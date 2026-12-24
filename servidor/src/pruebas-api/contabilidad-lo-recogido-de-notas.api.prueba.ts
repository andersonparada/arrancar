/**
 * CT-ORI-h2: las notas de crédito de una compra anterior al inicio contable que la apertura recogió. Anular la nota deja
 * el mayor de la puente igual al auxiliar.
 */
import { describe, expect, it } from 'vitest';
import { hallazgosDeLaCuenta, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { anularDocumento, documentoDeLaLinea } from './soporte/escenario-de-causa-del-descarte.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  armar,
  comprar,
  descartar,
  devolver,
  exigir,
  notaDeCredito,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();

async function conNota(usuario: string, antesDeArmar?: (p: EmpresaDePuente, notaId: string) => Promise<void>) {
  instalarDestinoFalso();
  const p = await prepararPuente(entorno, usuario);
  const factura = await comprar(p);
  const notaId = await notaDeCredito(p, factura.documentoId);
  await antesDeArmar?.(p, notaId);
  exigir(await armar(p));
  return { p, notaId };
}

const anularLaNota = async (p: EmpresaDePuente, notaId: string) =>
  anularDocumento(p.e.cuenta.propietario, await documentoDeLaLinea(notaId));

const puenteCuadra = (p: EmpresaDePuente) =>
  hallazgosDeLaCuenta(p.e.cuenta.propietario, '1.1 Puente de compras de activos');

describe('anular una nota de crédito que recogió la apertura', () => {
  it('marcada y sin aplicar: la puente sube lo que la nota le había quitado', async () => {
    const { p, notaId } = await conNota('notamarcada');
    const antes = await saldoDeLaCuenta(p.cuentas.puente);

    await anularLaNota(p, notaId);

    expect(await saldoDeLaCuenta(p.cuentas.puente)).toBe(antes + 200_000);
    expect(await puenteCuadra(p)).toEqual([]);
  });

  it('descartada y devuelta a la bandeja: la puente sigue cuadrando', async () => {
    const { p, notaId } = await conNota('notadevuelta', async (empresa, linea) => {
      await descartar(empresa, linea);
      exigir(await devolver(empresa, linea));
    });

    await anularLaNota(p, notaId);

    expect(await puenteCuadra(p)).toEqual([]);
  });
});
