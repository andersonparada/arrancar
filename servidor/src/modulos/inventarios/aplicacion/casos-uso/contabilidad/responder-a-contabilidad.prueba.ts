import { describe, expect, it } from 'vitest';
import { TIPOS_DE_INVENTARIO } from '../../../dominio/tipos-de-inventario.js';
import type { LecturasParaContabilidad } from '../../puertos/lecturas-para-contabilidad.js';
import { llavesDeEnlaceDeInventarios } from './responder-llaves-de-enlace.js';
import { ResponderSaldosDeAuxiliaresDeInventarios } from './responder-saldos-de-auxiliares.js';

const operador = { usuarioId: 'u', empresaId: 'e', cuentaId: 'c', esSuperacceso: false };
const cortes: unknown[] = [];
const cortesDelPuente: unknown[] = [];

const lecturas: LecturasParaContabilidad = {
  porFacturarAl: async () => [],
  proveedoresConPuentePendiente: async () => [],
  valorPorTipo: async () => [
    { tipoDeInventario: 'mercaderia', centavos: 5_000n },
    { tipoDeInventario: 'repuestos', centavos: 0n },
  ],
  pendienteEnElPuente: async (corte) => {
    cortesDelPuente.push(corte);
    return 700n;
  },
  estimacionDeDeterioro: async () => 300n,
  comprasSinRecibir: async (pedidos) => {
    cortes.push(pedidos);
    return { cantidad: 2, desde: '2026-01-05' };
  },
};

const carga = { obtener: async () => ({ fechaDeInicio: '2026-01-01', cerrada: true }) };

const responder = (verCostos: boolean, proposito: 'apertura' | 'cuadratura' = 'cuadratura') =>
  new ResponderSaldosDeAuxiliaresDeInventarios({
    lecturas,
    carga,
    inicioContable: { obtener: async () => null },
    permisos: { tiene: async () => verCostos },
  }).ejecutar(operador, { fecha: '2026-03-31', proposito, diasDeAvisoDelPuente: 10 });

const resumen = (lineas: { rol: string; llave: string | null; montoCentavos: number }[]) =>
  lineas.map((l) => [l.rol, l.llave, l.montoCentavos]);

describe('saldos de Inventarios para Contabilidad', () => {
  it('en la apertura informa el inventario por tipo, el puente y la estimación en negativo, sin ceros', async () => {
    const { lineas } = await responder(true, 'apertura');

    expect(resumen(lineas)).toEqual([
      ['inventario', 'mercaderia', 5_000],
      ['puente_compras_de_inventario', null, 700],
      ['estimacion_de_deterioro_de_inventarios', null, -300],
    ]);
  });

  it('en la cuadratura informa los siete tipos, el puente y la estimación, aun en cero', async () => {
    const { lineas } = await responder(true);

    expect(lineas).toHaveLength(TIPOS_DE_INVENTARIO.length + 2);
    expect(resumen(lineas)).toContainEqual(['inventario', 'repuestos', 0]);
    expect(resumen(lineas)).toContainEqual(['inventario', 'suministros', 0]);
  });

  it('el puente se corta con la fecha de inicio de la empresa', async () => {
    await responder(true);

    expect(cortesDelPuente.at(-1)).toMatchObject({ alCorte: '2026-03-31', fechaDeInicio: '2026-01-01' });
  });

  it('avisa las compras sin recibir desde los días configurados', async () => {
    const { pendientes } = await responder(true);

    expect(cortes.at(-1)).toMatchObject({ alCorte: '2026-03-31', emitidasHasta: '2026-03-20' });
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
