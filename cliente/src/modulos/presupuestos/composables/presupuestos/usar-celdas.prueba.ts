import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';
import {
  apiPresupuestos,
  type DatosRenglon,
  type LoteDeRenglones,
  type PresupuestoConRenglones,
  type Renglon,
} from '../../servicios/presupuestos.api';
import { filasDe } from './filas';
import { renglonDePrueba } from './renglon.soporte';
import { usarCeldas } from './usar-celdas';
import { usarGuardados } from './usar-guardados';

const ENERO = '2027-01-01';
const renglon = (id: string, monto: string) => renglonDePrueba({ id, monto, montoVigente: monto });
const guardado = (id: string, datos: DatosRenglon) => renglon(id, Number(datos.monto).toFixed(2));

/** Un servidor de mentira: la pantalla solo ve lo suyo al recargar. */
function montar(iniciales: Renglon[] = []) {
  let servidor = [...iniciales];
  let creados = 0;
  const lote = vi.spyOn(apiPresupuestos, 'lote').mockImplementation(async (_id, pedido: LoteDeRenglones) => {
    servidor = servidor.filter((r) => !pedido.quitar?.includes(r.id));
    servidor.push(...(pedido.agregar ?? []).map((datos) => guardado(`n${++creados}`, datos)));
    return {} as PresupuestoConRenglones;
  });
  const cambiar = vi.spyOn(apiPresupuestos, 'actualizarRenglon').mockImplementation(async (_id, renglonId, datos) => {
    servidor = servidor.map((r) => (r.id === renglonId ? guardado(renglonId, datos) : r));
    return renglon(renglonId, datos.monto!);
  });
  const renglones = ref<Renglon[]>([...iniciales]);
  const { escribir } = effectScope().run(() =>
    usarCeldas({
      presupuestoId: 'p1',
      renglones,
      guardados: usarGuardados(),
      recargar: async () => void (renglones.value = [...servidor]),
    }),
  )!;
  const montos = () => servidor.map((r) => `${r.id}=${r.montoVigente}`);
  return { escribir, lote, cambiar, montos, filas: () => filasDe(renglones.value) };
}

/** Una línea con la casilla de enero vacía: su único renglón es de febrero. */
const FEBRERO = renglonDePrueba({ id: 'feb', mes: '2027-02-01' });

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

describe('usarCeldas: corregir una casilla con su guardado pendiente', () => {
  it('en una casilla vacía, el primero crea y el segundo cambia', async () => {
    const { escribir, lote, cambiar, montos, filas } = montar([FEBRERO]);
    const fila = filas()[0]!;

    await Promise.all([escribir(fila, ENERO, '50'), escribir(fila, ENERO, '500')]);

    expect(lote).toHaveBeenCalledTimes(1);
    expect(cambiar).toHaveBeenCalledTimes(1);
    expect(montos()).toEqual(['feb=500.00', 'n1=500.00']);
  });

  it('500, 700 y otra vez 500 termina en 500', async () => {
    const { escribir, montos, filas } = montar([renglon('r1', '500.00')]);
    const fila = filas()[0]!;

    await Promise.all([escribir(fila, ENERO, '700'), escribir(fila, ENERO, '500')]);

    expect(montos()).toEqual(['r1=500.00']);
  });

  it('vaciada y escrita de nuevo, se quita y se crea', async () => {
    const { escribir, cambiar, montos, filas } = montar([renglon('r1', '500.00')]);
    const fila = filas()[0]!;

    await Promise.all([escribir(fila, ENERO, ''), escribir(fila, ENERO, '30')]);

    expect(cambiar).not.toHaveBeenCalled();
    expect(montos()).toEqual(['n1=30.00']);
  });

  it('con dos líneas iguales, no toca el renglón de la otra que subió a su lugar', async () => {
    const { escribir, montos, filas } = montar([renglon('r1', '500.00'), renglon('r2', '900.00')]);
    const primera = filas()[0]!;

    await Promise.all([escribir(primera, ENERO, ''), escribir(primera, ENERO, '30')]);

    expect(montos()).toEqual(['r2=900.00', 'n1=30.00']);
  });

  it('con dos líneas iguales, sigue a su renglón aunque haya cambiado de línea', async () => {
    const { escribir, montos, filas } = montar([renglon('r1', '500.00'), renglon('r2', '900.00')]);
    const [primera, segunda] = filas();

    await Promise.all([escribir(primera!, ENERO, ''), escribir(segunda!, ENERO, '950')]);

    expect(montos()).toEqual(['r2=950.00']);
  });
});
