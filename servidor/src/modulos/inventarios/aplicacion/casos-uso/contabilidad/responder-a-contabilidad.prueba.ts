import { describe, expect, it } from 'vitest';
import type { LecturasParaContabilidad } from '../../puertos/lecturas-para-contabilidad.js';
import { llavesDeEnlaceDeInventarios } from './responder-llaves-de-enlace.js';
import { ResponderSaldosDeAuxiliaresDeInventarios } from './responder-saldos-de-auxiliares.js';

const operador = { usuarioId: 'u', empresaId: 'e', cuentaId: 'c', esSuperacceso: false };
const cortes: unknown[] = [];

const lecturas: LecturasParaContabilidad = {
  valorPorTipo: async () => [
    { tipoDeInventario: 'mercaderia', centavos: 5_000n },
    { tipoDeInventario: 'repuestos', centavos: 0n },
  ],
  pendienteEnElPuente: async () => 700n,
  estimacionDeDeterioro: async () => 300n,
  comprasSinRecibir: async (pedidos) => {
    cortes.push(pedidos);
    return { cantidad: 2, desde: '2026-01-05' };
  },
};

const responder = (verCostos: boolean) =>
  new ResponderSaldosDeAuxiliaresDeInventarios({ lecturas, permisos: { tiene: async () => verCostos } }).ejecutar(
    operador,
    { fecha: '2026-03-31', proposito: 'cuadratura', diasDeAvisoDelPuente: 10 },
  );

describe('saldos de Inventarios para Contabilidad', () => {
  it('informa el inventario por tipo, el puente y la estimación en negativo, sin ceros', async () => {
    const { lineas } = await responder(true);

    expect(lineas.map((l) => [l.rol, l.llave, l.montoCentavos])).toEqual([
      ['inventario', 'mercaderia', 5_000],
      ['puente_compras_de_inventario', null, 700],
      ['estimacion_de_deterioro_de_inventarios', null, -300],
    ]);
  });

  it('avisa las compras sin recibir desde los días configurados', async () => {
    const { pendientes } = await responder(true);

    expect(cortes.at(-1)).toEqual({ alCorte: '2026-03-31', emitidasHasta: '2026-03-21' });
    expect(pendientes).toEqual(['Compras sin recibir por más de 10 días: 2, la más antigua del 05/01/2026.']);
  });

  it('sin ver costos marca los montos como reservados', async () => {
    expect((await responder(false)).montosReservados).toBe(true);
    expect((await responder(true)).montosReservados).toBe(false);
  });
});

describe('llaves de Inventarios', () => {
  it('ofrece los tipos, las causas y el soporte; lo ajeno, null', () => {
    expect(llavesDeEnlaceDeInventarios('inventario')).toHaveLength(7);
    expect(llavesDeEnlaceDeInventarios('faltantes_de_inventario')!.map((l) => l.llave)).toEqual([
      'con_soporte',
      'sin_soporte',
    ]);
    expect(llavesDeEnlaceDeInventarios('proveedores')).toBeNull();
  });
});
