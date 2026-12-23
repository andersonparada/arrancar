import { beforeEach, describe, expect, it } from 'vitest';
import { EscenarioDeAjustes } from '../../../pruebas/escenario-de-ajustes.js';
import { SoporteNoCompletable } from '../../errores-de-costo.js';

let e: EscenarioDeAjustes;

/** Entraron 100 lb a Q2.00 el 1 de agosto. */
beforeEach(async () => {
  e = new EscenarioDeAjustes();
  await e.registrarEntrada({ fecha: '2026-08-01', renglones: e.compra('100', '200.00') });
});

/** Un faltante de 5 lb (Q10.00) sin soporte, aprobado, con agosto ya cerrado. */
async function faltanteAprobado() {
  const registrado = await e.registrarAjuste([e.linea('-5', { causa: 'robo_o_hurto' })], { fecha: '2026-08-10' });
  await e.aprobarAjuste(registrado.id);
  e.cierres.cerrados = ['2026-08-01'];
  e.publicador.publicados.length = 0;
  const lineaId = registrado.lineas[0]!.id;
  const movimiento = e.kardex.movimientos.at(-1)!;
  return { ajusteId: registrado.id, lineaId, movimientoId: movimiento.id };
}

async function corregir(cantidad: string, movimientoDeOrigenId: string) {
  const linea = e.linea(cantidad, { causa: 'error_de_registro', movimientoDeOrigenId });
  const registrado = await e.registrarAjuste([linea]);
  await e.aprobarAjuste(registrado.id);
  e.publicador.publicados.length = 0;
}

describe('completar el soporte de un faltante aprobado', () => {
  it('con el mes cerrado publica el costo del faltante', async () => {
    const faltante = await faltanteAprobado();

    const ajuste = await e.completarSoporte(faltante.ajusteId, faltante.lineaId);

    expect(ajuste.lineas[0]).toMatchObject({ soporteNumero: 'Acta 1', tieneArchivo: true });
    expect(e.publicador.publicados.map(({ datos }) => datos)).toMatchObject([{ costoCentavos: 1_000 }]);
    expect(e.auditoria.acciones()).toContain('inventarios.ajustes:corregir');
  });

  it('descuenta lo que un error de registro vigente devolvió', async () => {
    const faltante = await faltanteAprobado();
    await corregir('2', faltante.movimientoId);

    await e.completarSoporte(faltante.ajusteId, faltante.lineaId);

    expect(e.publicador.publicados.map(({ datos }) => datos)).toMatchObject([{ costoCentavos: 600 }]);
  });

  it('corregido entero, no publica nada', async () => {
    const faltante = await faltanteAprobado();
    await corregir('5', faltante.movimientoId);

    await e.completarSoporte(faltante.ajusteId, faltante.lineaId);

    expect(e.publicador.publicados).toEqual([]);
  });

  it('no se completa dos veces ni sin número', async () => {
    const faltante = await faltanteAprobado();

    await expect(e.completarSoporte(faltante.ajusteId, faltante.lineaId, null)).rejects.toThrow(SoporteNoCompletable);
    await e.completarSoporte(faltante.ajusteId, faltante.lineaId);
    await expect(e.completarSoporte(faltante.ajusteId, faltante.lineaId)).rejects.toThrow(SoporteNoCompletable);
  });
});
