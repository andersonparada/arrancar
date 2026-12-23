import { describe, expect, it } from 'vitest';
import { escenarioDePrecios } from '../../../pruebas/escenario-de-precios.js';
import type { SolicitudDePrecio } from '../../dto/labor.dto.js';

type Pedido = Pick<SolicitudDePrecio, 'precio' | 'vigenteDesde' | 'localidadId'>;

const general = (precio: string, vigenteDesde: string): Pedido => ({ precio, vigenteDesde, localidadId: null });
const enSur = (precio: string, vigenteDesde: string): Pedido => ({ precio, vigenteDesde, localidadId: 'sur' });

const permutaciones = <T>(lista: readonly T[]): T[][] =>
  lista.length === 0
    ? [[]]
    : lista.flatMap((uno, i) => permutaciones(lista.filter((_, j) => j !== i)).map((resto) => [uno, ...resto]));

/** Escribe en ese orden y reintenta lo rechazado mientras algo entre; devuelve las filas vigentes. */
async function escribir(pedidos: readonly Pedido[]) {
  const escenario = escenarioDePrecios();
  const mundo = await escenario.reiniciar();
  const forma = await escenario.crearForma();
  await escenario.poner(forma, { precio: '10', vigenteDesde: '2026-12-13' });
  let pendientes = [...pedidos];
  for (let entraron = 1; entraron > 0;) {
    const rechazados: Pedido[] = [];
    for (const pedido of pendientes) await escenario.poner(forma, pedido).catch(() => rechazados.push(pedido));
    entraron = pendientes.length - rechazados.length;
    pendientes = rechazados;
  }
  return mundo.precios.filas
    .map(({ localidadId, precio, vigenteDesde, motivo }) => ({ localidadId, precio, vigenteDesde, motivo }))
    .sort((a, b) => `${a.localidadId}${a.vigenteDesde}`.localeCompare(`${b.localidadId}${b.vigenteDesde}`));
}

/** La línea de una finca: el general hasta su primer precio propio y, desde ahí, los propios. */
function bajasSinMotivo(filas: Awaited<ReturnType<typeof escribir>>): number {
  const propios = filas.filter((f) => f.localidadId === 'sur');
  const generales = filas.filter((f) => f.localidadId === null);
  const primero = propios[0]?.vigenteDesde ?? '9999-12-31';
  const lineas = [generales, [...generales.filter((f) => f.vigenteDesde < primero), ...propios]];
  return lineas.flatMap((linea) =>
    linea.filter((f, i) => i > 0 && f.motivo === null && Number(f.precio) < Number(linea[i - 1]!.precio)),
  ).length;
}

describe('con fechas futuras, en cualquier orden', () => {
  it('nunca termina con una baja sin motivo', async () => {
    const pedidos = [
      general('15', '2027-01-05'),
      enSur('11', '2027-01-01'),
      enSur('9', '2027-01-15'),
      enSur('12', '2027-01-20'),
    ];
    for (const orden of permutaciones(pedidos)) expect(bajasSinMotivo(await escribir(orden))).toBe(0);
  });

  it('un juego sin bajas llega a las mismas filas, reintentando lo rechazado', async () => {
    const pedidos = [general('15', '2027-01-05'), enSur('11', '2027-01-01'), enSur('13', '2027-01-15')];
    const esperadas = await escribir(pedidos);

    expect(esperadas).toHaveLength(4);
    expect(esperadas.map((f) => f.motivo)).toEqual([null, null, null, null]);
    for (const orden of permutaciones(pedidos)) expect(await escribir(orden)).toEqual(esperadas);
  });
});
