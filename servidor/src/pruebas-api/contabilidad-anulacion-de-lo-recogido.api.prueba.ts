/**
 * CT-ORI-h1: anular una compra que la apertura ya traía. La contabilidad la quita con una partida contraria fechada en
 * la anulación y reversa lo que se le hubiera hecho después; el mayor y el auxiliar de la puente siguen cuadrando. Las
 * pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { hallazgosDeLaCuenta, partidasDelOrigen, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  armar,
  carga,
  comprar,
  descartar,
  exigir,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
const PUENTE = '1.1 Puente de compras de activos';
const RECURSO = 'libro-de-compras.documentos';
let p: EmpresaDePuente;
let entera: { documentoId: string; lineaId: string };
let descartada: { documentoId: string; lineaId: string };

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'anularecogido');
  entera = await comprar(p);
  descartada = await comprar(p);
  exigir(await armar(p));
});

const anular = async (documentoId: string) =>
  exigir(
    await p.e.cuenta.propietario.post(`/api/libro-de-compras/documentos/${documentoId}/anular`, {
      causa: 'fel_anulada_por_el_emisor',
      motivo: 'Anulada por el emisor',
    }),
  );

/** Cuánto mueve el mayor de cada cuenta al hacer algo, en centavos. */
async function movimiento(hacer: () => Promise<unknown>) {
  const nombres = ['puente', 'iva', 'transitoria', 'gasto', 'proveedores'] as const;
  const saldos = () => Promise.all(nombres.map((nombre) => saldoDeLaCuenta(p.cuentas[nombre])));
  const antes = await saldos();
  await hacer();
  const despues = await saldos();
  return Object.fromEntries(nombres.map((nombre, i) => [nombre, despues[i]! - antes[i]!]));
}

describe('anular una compra que la apertura traía', () => {
  it('no se puede eliminar: la apertura ya la incluye', async () => {
    const respuesta = await p.e.cuenta.propietario.delete(`/api/libro-de-compras/documentos/${entera.documentoId}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('compra_incluida_en_la_apertura');
  });

  it('quita la puente y el IVA, y deja en la transitoria la deuda que Cuentas por pagar no informó', async () => {
    const cambio = await movimiento(() => anular(entera.documentoId));

    expect(cambio).toEqual({
      puente: -1_000_000,
      iva: -120_000,
      transitoria: 1_120_000,
      gasto: 0,
      proveedores: 0,
    });
    expect(await partidasDelOrigen(RECURSO, entera.documentoId)).toBe(1);
  });

  it('descartada después de armar: reversa el descarte y la puente no se mueve dos veces', async () => {
    const alDescartar = await movimiento(() => descartar(p, descartada.lineaId));
    expect(alDescartar).toMatchObject({ puente: -1_000_000, transitoria: 1_000_000 });

    const cambio = await movimiento(() => anular(descartada.documentoId));

    expect(cambio).toMatchObject({ puente: 0, transitoria: 120_000, iva: -120_000 });
    // Solo queda la compra previa, que sigue sin capitalizar.
    expect(await saldoDeLaCuenta(p.cuentas.puente)).toBe(1_000_000);
  });

  it('el mayor de la puente coincide con el auxiliar', async () => {
    expect(await hallazgosDeLaCuenta(p.e.cuenta.propietario, PUENTE)).toEqual([]);
  });

  it('al armar otra vez las trae y las vuelve a quitar: nada cuenta dos veces', async () => {
    const cuentas = ['puente', 'iva', 'transitoria', 'gasto'] as const;
    const saldos = () => Promise.all(cuentas.map((nombre) => saldoDeLaCuenta(p.cuentas[nombre])));
    const [puente, iva, transitoria, gasto] = await saldos();
    // Al rearmar, el descarte queda «antes de armar»: la línea ya no estaba en la puente y su Haber va a la transitoria.
    const despues = [puente, iva, transitoria! - 1_000_000, gasto];

    for (let vez = 0; vez < 2; vez += 1) {
      exigir(await carga(p, 'reabrir'));
      exigir(await carga(p, 'cerrar'));

      expect(await saldos()).toEqual(despues);
      expect(await hallazgosDeLaCuenta(p.e.cuenta.propietario, PUENTE)).toEqual([]);
    }
  });

  it('borrar la empresa entera no lo impide', async () => {
    await comoPropietario('delete from core.empresas where id = $1', [p.e.cuenta.empresaId]);
  });
});
