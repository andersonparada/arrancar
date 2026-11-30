import { beforeEach, describe, expect, it } from 'vitest';
import { ConteoConMovimientosPosteriores } from '../../../dominio/errores-de-conteo.js';
import { MesCerrado } from '../../../dominio/errores-de-kardex.js';
import { EscenarioDeConteos } from '../../../pruebas/escenario-de-conteos.js';
import { ARTICULO } from '../../../pruebas/escenario-del-kardex.js';

let e: EscenarioDeConteos;

beforeEach(async () => {
  e = new EscenarioDeConteos();
  await e.registrarEntrada();
});

describe('CerrarConteo: la existencia de cada línea y el mes del conteo', () => {
  it('lo movido después de contar una línea no es diferencia', async () => {
    e.politicaDeConteos.bloquea = false;
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '100');
    await e.registrarSalida('4');

    const cerrado = await e.cerrarConteo(conteo.id);

    expect(cerrado.ajusteId).toBeNull();
    expect(cerrado.lineas[0]).toMatchObject({ existenciaAlCerrar: '100.0000', contado: '100.0000' });
  });

  it('un artículo que cambió de categoría durante un conteo parcial conserva su existencia', async () => {
    const conteo = await e.abrirConteo({ categoriaId: 'categoria-1' });
    await e.contar(conteo.id, '100');
    e.conteos.categoriasDeArticulos.set(ARTICULO, 'categoria-2');

    const cerrado = await e.cerrarConteo(conteo.id);

    expect(cerrado.ajusteId).toBeNull();
    expect(cerrado.lineas[0]).toMatchObject({ existenciaAlCerrar: '100.0000' });
  });

  it('con diferencias rechaza el cierre si el mes del conteo se cerró mientras se contaba', async () => {
    const conteo = await e.abrirConteo();
    await e.contar(conteo.id, '90');
    e.cierres.cerrados = ['2026-09-01'];

    await expect(e.cerrarConteo(conteo.id)).rejects.toThrow(MesCerrado);
    expect(e.ajustes.guardados.size).toBe(0);
  });
});

describe('AbrirConteo: la fecha del conteo', () => {
  it('con fecha pasada exige que la bodega no se haya movido después de esa fecha', async () => {
    await expect(e.abrirConteo({ fecha: '2026-08-31' })).rejects.toThrow(ConteoConMovimientosPosteriores);
    await expect(e.abrirConteo({ fecha: '2026-09-01' })).resolves.toMatchObject({ estado: 'en_curso' });
  });

  it('exige que el mes de la fecha del conteo esté abierto', async () => {
    e.cierres.cerrados = ['2026-09-01'];

    await expect(e.abrirConteo()).rejects.toThrow(MesCerrado);
  });
});
