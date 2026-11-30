import { beforeEach, describe, expect, it } from 'vitest';
import { BajaInvalida } from '../../../dominio/errores-de-baja.js';
import { FaltanteNoPropuesto } from '../../../dominio/errores-de-inventario.js';
import { armarBajas, solicitudDeBaja, type EscenarioDeBajas } from '../../../pruebas/escenario-de-bajas.soporte.js';
import { inventarioCerrado } from '../../../pruebas/inventario-cerrado.soporte.js';

let e: EscenarioDeBajas;

beforeEach(() => {
  e = armarBajas();
});

const porFaltante = (activo: Parameters<typeof solicitudDeBaja>[0], inventarioId: string, cantidad?: number) =>
  solicitudDeBaja(activo, { causa: 'faltante_de_inventario', inventarioId, cantidad });

describe('Baja por faltante de inventario', () => {
  it('da de baja un activo que el inventario cerrado no encontró y deja la baja ligada a él', async () => {
    const tractor = await e.activoEnUso();
    const inventarioId = await inventarioCerrado(e.inventarios, [{ activo: tractor, resultado: 'no_encontrado' }]);

    const baja = await e.darDeBaja(porFaltante(tractor, inventarioId));

    expect(baja).toMatchObject({ causa: 'faltante_de_inventario', inventarioId });
    expect(baja.avisos.map((aviso) => aviso.codigo)).toContain('faltante_con_iva');
  });

  it('divide el grupo con causa «inventario» y da de baja solo las 2 sillas que faltan', async () => {
    const sillas = await e.activoEnUso({ datos: { cantidad: 50 } });
    const inventarioId = await inventarioCerrado(e.inventarios, [
      { activo: sillas, resultado: 'encontrado', cantidadEncontrada: 48 },
    ]);

    const baja = await e.darDeBaja(porFaltante(sillas, inventarioId, 2));

    const [pedido] = e.separador.pedidos;
    expect(pedido).toMatchObject({ cantidad: 2, causa: 'inventario' });
    expect(pedido!.motivo).toContain('Faltante de inventario');
    expect(baja).toMatchObject({ activo: { cantidad: 2 }, inventarioId });
    expect(sillas.instantanea()).toMatchObject({ cantidad: 48, estado: 'en_uso' });
  });

  it('no acepta más unidades de las que el inventario propone, y tampoco dos veces la misma', async () => {
    const sillas = await e.activoEnUso({ datos: { cantidad: 50 } });
    const inventarioId = await inventarioCerrado(e.inventarios, [
      { activo: sillas, resultado: 'encontrado', cantidadEncontrada: 48 },
    ]);

    await expect(e.darDeBaja(porFaltante(sillas, inventarioId, 3))).rejects.toBeInstanceOf(FaltanteNoPropuesto);
    await expect(e.darDeBaja(porFaltante(sillas, inventarioId))).rejects.toBeInstanceOf(FaltanteNoPropuesto);
    await e.darDeBaja(porFaltante(sillas, inventarioId, 2));
    await expect(e.darDeBaja(porFaltante(sillas, inventarioId, 1))).rejects.toBeInstanceOf(FaltanteNoPropuesto);
  });

  it('no acepta un activo que el inventario encontró ni uno que no está en él', async () => {
    const encontrado = await e.activoEnUso();
    const ajeno = await e.activoEnUso();
    const inventarioId = await inventarioCerrado(e.inventarios, [{ activo: encontrado, resultado: 'encontrado' }]);

    await expect(e.darDeBaja(porFaltante(encontrado, inventarioId))).rejects.toBeInstanceOf(FaltanteNoPropuesto);
    await expect(e.darDeBaja(porFaltante(ajeno, inventarioId))).rejects.toBeInstanceOf(FaltanteNoPropuesto);
    expect(e.bajas.registros.size).toBe(0);
  });

  it('exige el inventario con esa causa, y no lo admite con otra', async () => {
    const tractor = await e.activoEnUso();
    const inventarioId = await inventarioCerrado(e.inventarios, [{ activo: tractor, resultado: 'no_encontrado' }]);

    await expect(e.darDeBaja(solicitudDeBaja(tractor, { causa: 'faltante_de_inventario' }))).rejects.toBeInstanceOf(
      BajaInvalida,
    );
    await expect(e.darDeBaja(solicitudDeBaja(tractor, { causa: 'robo', inventarioId }))).rejects.toBeInstanceOf(
      BajaInvalida,
    );
  });
});
