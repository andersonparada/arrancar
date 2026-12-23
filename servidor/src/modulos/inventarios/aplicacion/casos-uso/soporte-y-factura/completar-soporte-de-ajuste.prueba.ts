import { beforeEach, describe, expect, it } from 'vitest';
import { EscenarioDeAjustes } from '../../../pruebas/escenario-de-ajustes.js';
import { FechaDeSoporteNoValida } from '../../../dominio/errores-de-ajuste.js';
import { SoporteNoCompletable } from '../../errores-de-costo.js';
import { LineaSinMovimiento, SoporteNoValido } from '../../errores-de-soporte-y-factura.js';
import { CompletarSoporteDeAjuste } from './completar-soporte-de-ajuste.js';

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

/** El mismo faltante con su archivo ya puesto, pero sin número: se aprobó sin soporte. */
async function faltanteConArchivo() {
  const registrado = await e.registrarAjuste([e.linea('-5', { causa: 'robo_o_hurto' })], { fecha: '2026-08-10' });
  const lineaId = registrado.lineas[0]!.id;
  await e.subirSoporte(registrado.id, lineaId);
  await e.aprobarAjuste(registrado.id);
  return { ajusteId: registrado.id, lineaId };
}

const completarEnJson = (destino: { ajusteId: string; lineaId: string }, cambios: object = {}) => {
  const caso = new CompletarSoporteDeAjuste(e.dependenciasDeSoporteYFactura);
  const pedido = { ...destino, soporteNumero: 'Acta 2', soporteFecha: null, soporteArchivoId: null, ...cambios };
  return caso.ejecutar(e.operador, pedido, e.vista);
};

describe('completar sin mandar el archivo con la solicitud', () => {
  it('si la línea ya tiene archivo basta el número, y puede completarlo quien registró el ajuste', async () => {
    const faltante = await faltanteConArchivo();

    const ajuste = await completarEnJson(faltante, { soporteFecha: '2026-08-09' });

    expect(ajuste.lineas[0]).toMatchObject({ conSoporte: true, soporteFecha: '2026-08-09' });
    expect(e.archivos.desligados).toEqual([]);
  });

  it('con otro archivo subido antes, el anterior queda desligado y no se borra', async () => {
    const faltante = await faltanteConArchivo();
    const anterior = [...e.soportes.guardados.keys()][0]!;
    e.archivos.disponibles.set('nuevo', e.operador.usuarioId);

    await completarEnJson(faltante, { soporteArchivoId: 'nuevo' });

    expect(e.archivos.desligados).toEqual([{ lineaId: faltante.lineaId, archivoId: anterior }]);
    expect(e.soportes.guardados.has(anterior)).toBe(true);
  });

  it('un archivo ajeno o una fecha futura se rechazan, y una línea sin movimiento también', async () => {
    const faltante = await faltanteConArchivo();

    await expect(completarEnJson(faltante, { soporteArchivoId: 'ajeno' })).rejects.toThrow(SoporteNoValido);
    await expect(completarEnJson(faltante, { soporteFecha: '2099-01-01' })).rejects.toThrow(FechaDeSoporteNoValida);
    delete e.ajustes.extras.get(faltante.lineaId)!.movimientoId;
    await expect(completarEnJson(faltante)).rejects.toThrow(LineaSinMovimiento);
  });
});
