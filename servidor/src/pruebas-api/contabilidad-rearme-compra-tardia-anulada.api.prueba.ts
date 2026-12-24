/**
 * CT-ORI-h1: una compra anterior al inicio registrada con la apertura armada y después anulada. Al armar otra vez la
 * apertura nueva la trae (se anuló después del corte), así que la anulación se asienta como la de una recogida, tanto si
 * antes se reversó su partida (anulada por el emisor, o con su mes cerrado) como si se anuló (error de captura).
 */
import { describe, expect, it } from 'vitest';
import { hallazgosDeLaCuenta, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, reabrirMes, revisar } from './soporte/escenario-de-cierre-mensual.js';
import {
  carga,
  comprar,
  descartar,
  exigir,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
const CUENTAS = ['proveedores', 'puente', 'transitoria', 'iva', 'gasto'] as const;
const EN_CERO = { proveedores: 0, puente: 0, transitoria: 0, iva: 0, gasto: 0 };
/** La contraria quita también el IVA, que la apertura del contador traería (aquí no la hay). */
const REARMADA = { ...EN_CERO, iva: -120_000 };

type Causa = 'error_de_captura' | 'fel_anulada_por_el_emisor';

interface Caso {
  usuario: string;
  causa: Causa;
  mesCerrado?: boolean;
  descartada?: boolean;
}

/** Las diferencias de la puente y de Proveedores en el mes de la partida y en el de la anulación (hoy). */
async function diferencias({ e }: EmpresaDePuente): Promise<string[]> {
  const { propietario } = e.cuenta;
  const enero = (await revisar(propietario, 1)).hallazgos as { codigo: string; mensaje: string }[];
  const deEnero = enero.filter(
    ({ codigo, mensaje }) => codigo === 'cuadratura_con_diferencia' && /Puente|Proveedores/.test(mensaje),
  );
  return [
    ...deEnero.map(({ mensaje }) => mensaje),
    ...(await hallazgosDeLaCuenta(propietario, '1.1 Puente de compras de activos')),
    ...(await hallazgosDeLaCuenta(propietario, '1.3 Proveedores')),
  ];
}

const saldos = async ({ cuentas }: EmpresaDePuente) =>
  Object.fromEntries(await Promise.all(CUENTAS.map(async (n) => [n, await saldoDeLaCuenta(cuentas[n])] as const)));

/** Registra la compra con la apertura ya armada, la anula hoy y deja enero como estaba. */
async function comprarTardeYAnular({ usuario, causa, mesCerrado, descartada }: Caso): Promise<EmpresaDePuente> {
  const p = await prepararPuente(entorno, usuario, { sinCompraPrevia: true, modulos: ['bancos', 'cuentas-por-pagar'] });
  const { documentoId, lineaId } = await comprar(p, { fecha: '2025-12-10' });
  if (descartada) await descartar(p, lineaId);
  const { propietario } = p.e.cuenta;
  if (mesCerrado) exigir(await cerrarMes(propietario, 1, { motivo: 'Prueba' }));
  exigir(await propietario.post(`/api/libro-de-compras/documentos/${documentoId}/anular`, { causa, motivo: 'Prueba' }));
  if (mesCerrado) exigir(await reabrirMes(propietario, 1));
  return p;
}

describe('rearmar con una compra registrada tarde y anulada', () => {
  it.each<Caso>([
    { usuario: 'tardiaemisor', causa: 'fel_anulada_por_el_emisor' },
    { usuario: 'tardiaerror', causa: 'error_de_captura' },
    { usuario: 'tardiacerrado', causa: 'error_de_captura', mesCerrado: true },
    { usuario: 'tardiadescarte', causa: 'fel_anulada_por_el_emisor', descartada: true },
    { usuario: 'tardiadescarteerror', causa: 'error_de_captura', descartada: true },
  ])('$usuario: Proveedores y la puente quedan en cero en dos rearmes seguidos', async (caso) => {
    const p = await comprarTardeYAnular(caso);
    expect(await saldos(p)).toEqual(EN_CERO);

    for (let vez = 0; vez < 2; vez += 1) {
      exigir(await carga(p, 'reabrir'));
      exigir(await carga(p, 'cerrar'));

      const transitoria = caso.descartada ? -1_000_000 : 0;
      expect(await saldos(p)).toEqual({ ...REARMADA, transitoria });
      expect(await diferencias(p)).toEqual([]);
    }
  });
});

describe('mover el inicio hacia adelante con una compra anulada sin partida', () => {
  it('la apertura nueva la trae y su anulación la quita', async () => {
    const p = await prepararPuente(entorno, 'tardiamovida', {
      sinCompraPrevia: true,
      modulos: ['bancos', 'cuentas-por-pagar'],
    });
    const { documentoId } = await comprar(p, { fecha: '2026-01-15' });
    const { propietario } = p.e.cuenta;
    const anulacion = { causa: 'error_de_captura', motivo: 'Prueba' };
    exigir(await propietario.post(`/api/libro-de-compras/documentos/${documentoId}/anular`, anulacion));
    expect(await saldos(p)).toEqual(EN_CERO);

    const inicio = { fecha: '2026-02-01', caso: 'posterior', mascara: '9.9.99.99', motivo: 'Empieza en febrero' };
    exigir(await propietario.put('/api/contabilidad/inicio', inicio));
    exigir(await propietario.post('/api/contabilidad/hechos/reprocesar', {}));

    expect(await saldos(p)).toEqual(REARMADA);
    expect(await hallazgosDeLaCuenta(propietario, '1.3 Proveedores')).toEqual([]);
  });
});
