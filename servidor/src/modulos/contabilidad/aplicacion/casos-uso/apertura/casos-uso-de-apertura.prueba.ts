import { beforeEach, describe, expect, it } from 'vitest';
import { datosDeFactura, eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { AperturaSinEnlace } from '../../../dominio/errores.js';
import { MesesCerradosDesdeLaApertura } from '../../../dominio/errores-de-inicio.js';
import { PeriodoContableCerrado } from '../../../dominio/errores-de-partida.js';
import {
  armarEscenarioDeApertura,
  operador,
  saldosDeBancos,
  saldosDeCuentasPorPagar,
} from '../../../pruebas/escenario-de-apertura.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeApertura>>;
let e: Escenario;

beforeEach(async () => {
  e = await armarEscenarioDeApertura();
  e.saldos.respuestas = [
    { modulo: 'bancos', saldos: saldosDeBancos() },
    { modulo: 'cuentas-por-pagar', saldos: saldosDeCuentasPorPagar() },
  ];
});

/** Debe − Haber de las líneas de todas las partidas dadas en una cuenta. */
function movimientoEn(cuentaId: string, partidas: ReturnType<Escenario['aperturasDeModulos']>): number {
  return partidas
    .flatMap((partida) => partida.lineas)
    .filter((linea) => linea.cuentaId === cuentaId)
    .reduce((suma, { debe, haber }) => suma + debe - haber, 0);
}

describe('armar las aperturas de los módulos', () => {
  it('arma una partida contabilizada por módulo, contra la puente, con la fecha de inicio', async () => {
    const armadas = await e.armar.ejecutar(operador, await e.inicio());

    const partidas = e.aperturasDeModulos();
    expect(armadas).toBe(2);
    expect(partidas.map((p) => p.instantanea().origenModulo)).toEqual(['bancos', 'cuentas-por-pagar']);
    for (const partida of partidas) {
      expect(partida.instantanea()).toMatchObject({
        tipo: 'apertura',
        estado: 'contabilizada',
        fecha: '2026-01-01',
        origenDocumentoId: operador.empresaId,
        hechoEventoId: null,
      });
      expect(partida.instantanea().numero).not.toBeNull();
    }
    expect(partidas.map((p) => p.instantanea().glosa)).toEqual([
      'Apertura de Bancos al 2026-01-01',
      'Apertura de Cuentas por pagar al 2026-01-01',
    ]);
  });

  it('con un módulo que no se ve completo no arma ninguna y dice quién puede', async () => {
    const alcanceIncompleto = 'Pida a un usuario que vea todos los fondos.';
    const saldos = { nombreDelModulo: 'Caja chica', lineas: [], pendientes: [], alcanceIncompleto };
    e.saldos.respuestas.push({ modulo: 'caja-chica', saldos });

    const armar = e.armar.ejecutar(operador, await e.inicio());

    await expect(armar).rejects.toMatchObject({ codigo: 'apertura_sin_alcance_total', message: alcanceIncompleto });
    expect(e.aperturasDeModulos()).toEqual([]);
  });

  it('pide los saldos al día anterior al inicio con el propósito de apertura', async () => {
    await e.armar.ejecutar(operador, await e.inicio());

    expect(e.saldos.preguntas).toEqual([{ fecha: '2025-12-31', proposito: 'apertura' }]);
  });

  it('pone cada saldo en su cuenta y deja la puente con el neto de los módulos', async () => {
    await e.armar.ejecutar(operador, await e.inicio());
    const partidas = e.aperturasDeModulos();

    expect(movimientoEn(e.banco.id, partidas)).toBe(150_000);
    expect(movimientoEn(e.cuentasDeHechos.proveedores.id, partidas)).toBe(-80_000);
    expect(movimientoEn(e.cuentasDeApertura.retenciones.id, partidas)).toBe(-2_000);
    expect(movimientoEn(e.cuentasDeApertura.puente.id, partidas)).toBe(-68_000);
  });

  it('la cuenta bancaria de la línea es la llave de Bancos y el tercero, el del proveedor', async () => {
    await e.armar.ejecutar(operador, await e.inicio());
    const lineas = e.aperturasDeModulos().flatMap((partida) => partida.lineas);

    expect(lineas.find((l) => l.cuentaId === e.banco.id)?.cuentaBancariaId).toBe('banco-1');
    expect(lineas.find((l) => l.cuentaId === e.cuentasDeHechos.proveedores.id)?.terceroId).toBe('tercero-1');
  });

  it('deja constancia en el inicio de quién y cuándo, aunque ningún módulo tenga saldos', async () => {
    e.saldos.respuestas = [];
    const inicio = await e.inicio();

    expect(await e.armar.ejecutar(operador, inicio)).toBe(0);

    expect(inicio.tieneLaAperturaArmada).toBe(true);
    expect(inicio.instantanea().iniciadaPor).toBe(operador.usuarioId);
    expect(e.aperturasDeModulos()).toEqual([]);
  });

  it('toma el candado de contabilizar antes de tocar períodos y números', async () => {
    await e.armar.ejecutar(operador, await e.inicio());

    expect(e.hechos.candados).toEqual(['contabilizar']);
  });

  it('sin enlace de la puente no arma nada y lo dice', async () => {
    e.enlaces.quitar('puente_de_apertura');

    await expect(e.armar.ejecutar(operador, await e.inicio())).rejects.toThrow(AperturaSinEnlace);
  });

  it('sin la cuenta de las retenciones de apertura, tampoco', async () => {
    e.enlaces.quitar('retenciones_de_apertura');

    await expect(e.armar.ejecutar(operador, await e.inicio())).rejects.toThrow(/retenciones_de_apertura/);
  });

  it('con el mes del inicio cerrado, el período lo impide', async () => {
    e.periodos.poner(2026, 1, 'cerrado');

    await expect(e.armar.ejecutar(operador, await e.inicio())).rejects.toThrow(PeriodoContableCerrado);
  });
});

describe('cancelar las aperturas de los módulos', () => {
  it('anula cada partida con su rastro en la auditoría y deja el inicio por armar', async () => {
    const inicio = await e.inicio();
    await e.armar.ejecutar(operador, inicio);

    const canceladas = await e.cancelar.ejecutar(operador, { inicio, motivo: 'Se reabrió la carga' });

    expect(canceladas).toBe(2);
    expect(e.aperturasDeModulos().map((p) => p.instantanea().estado)).toEqual(['anulada', 'anulada']);
    expect(e.auditoria.acciones()).toEqual(['contabilidad.partidas:anular', 'contabilidad.partidas:anular']);
    expect(e.auditoria.entradas[0]).toMatchObject({ motivo: 'Se reabrió la carga' });
    expect(inicio.tieneLaAperturaArmada).toBe(false);
  });

  it('con el período de una apertura cerrado, la cancelación se veta', async () => {
    const inicio = await e.inicio();
    await e.armar.ejecutar(operador, inicio);
    e.periodos.poner(2026, 1, 'cerrado');

    await expect(e.cancelar.ejecutar(operador, { inicio, motivo: 'x' })).rejects.toThrow(MesesCerradosDesdeLaApertura);
  });

  it('se pueden volver a armar después de cancelarlas', async () => {
    const inicio = await e.inicio();
    await e.armar.ejecutar(operador, inicio);
    await e.cancelar.ejecutar(operador, { inicio, motivo: 'x' });

    await e.armar.ejecutar(operador, inicio);

    const vigentes = e.aperturasDeModulos().filter((p) => p.instantanea().estado === 'contabilizada');
    expect(vigentes).toHaveLength(2);
  });

  it('anula lo anterior al inicio registrado tarde y lo deja como anterior al inicio, para no contarlo dos veces', async () => {
    const inicio = await e.inicio();
    await e.armar.ejecutar(operador, inicio);
    const evento = {
      ...eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura({ fechaDeEfecto: '2025-12-31' }), 2),
      ocurridoEn: new Date(),
    };
    await e.avisar(evento);
    expect(e.partidasAutomaticas()[0]!.instantanea()).toMatchObject({ fecha: '2026-01-01', estado: 'contabilizada' });

    await e.cancelar.ejecutar(operador, { inicio, motivo: 'Se reabrió la carga' });

    expect(e.partidasAutomaticas()[0]!.instantanea().estado).toBe('anulada');
    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'anterior_al_inicio', fechaDelHecho: '2025-12-31' });
    expect(e.auditoria.acciones()).toHaveLength(3);
  });

  const facturaTardia = () => ({
    ...eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura({ fechaDeEfecto: '2025-12-20' }), 2),
    ocurridoEn: new Date(),
  });
  const anulacionDe = (fecha: string) => ({
    ...eventoRegistrado(
      'libro-de-compras.documento_anulado',
      {
        documentoId: 'doc-1',
        empresaId: 'e',
        destino: 'cuentas-por-pagar',
        fecha,
        // Anulada por el emisor: se reversa aunque el período siga abierto.
        causa: 'fel_anulada_por_el_emisor',
        periodoDeclarado: false,
      },
      2,
    ),
    ocurridoEn: new Date(),
  });

  it('con una reversa también anterior al inicio anula las dos, la reversa primero', async () => {
    const inicio = await e.inicio();
    await e.armar.ejecutar(operador, inicio);
    await e.avisar(facturaTardia());
    await e.avisar(anulacionDe('2025-12-28'));
    expect(e.partidasAutomaticas()).toHaveLength(2);

    await e.cancelar.ejecutar(operador, { inicio, motivo: 'x' });

    expect(e.partidasAutomaticas().map((p) => p.instantanea().estado)).toEqual(['anulada', 'anulada']);
    // La de la reversa al anular el documento, las dos aperturas y las dos tardías.
    expect(e.auditoria.acciones()).toHaveLength(5);
  });

  it('la compra anulada después del inicio: anula también su reversa y la anulación queda pendiente', async () => {
    const inicio = await e.inicio();
    await e.armar.ejecutar(operador, inicio);
    await e.avisar(facturaTardia());
    const anulacion = anulacionDe('2026-02-10');
    await e.avisar(anulacion);

    await e.cancelar.ejecutar(operador, { inicio, motivo: 'x' });

    const estados = e.partidasAutomaticas().map((p) => [p.instantanea().reversaDeId !== null, p.instantanea().estado]);
    expect(estados).toEqual([
      [false, 'anulada'],
      [true, 'anulada'],
    ]);
    expect(e.hechos.de(anulacion.id)?.estado).toBe('pendiente');
  });

  it('no toca lo registrado a tiempo, con fecha del inicio o posterior', async () => {
    const inicio = await e.inicio();
    await e.armar.ejecutar(operador, inicio);
    const evento = eventoRegistrado(
      'libro-de-compras.documento_registrado',
      datosDeFactura({ fechaDeEfecto: '2026-01-01' }),
      2,
    );
    await e.avisar(evento);

    await e.cancelar.ejecutar(operador, { inicio, motivo: 'x' });

    expect(e.partidasAutomaticas()[0]!.instantanea().estado).toBe('contabilizada');
    expect(e.hechos.de(evento.id)?.estado).toBe('contabilizado');
  });
});

describe('quitar la apertura con meses cerrados después del suyo (CT-FI-c)', () => {
  async function armada() {
    const inicio = await e.inicio();
    await e.armar.ejecutar(operador, inicio);
    return inicio;
  }
  const cancelar = async () => e.cancelar.ejecutar(operador, { inicio: await e.inicio(), motivo: 'x' });
  const vigentes = () => e.aperturasDeModulos().map((p) => p.instantanea().estado);

  it('con el mes de la apertura abierto y uno posterior cerrado, rechaza y no anula ninguna', async () => {
    await armada();
    e.periodos.poner(2026, 2, 'cerrado');

    await expect(cancelar()).rejects.toThrow('febrero de 2026 está cerrado');
    expect(vigentes()).toEqual(['contabilizada', 'contabilizada']);
  });

  it('con varios cerrados nombra el último y dice cuántos son', async () => {
    await armada();
    e.periodos.poner(2026, 2, 'cerrado');
    e.periodos.poner(2026, 13, 'cerrado');

    await expect(cancelar()).rejects.toThrow(/hay 2 meses cerrados.*empezando por el cierre del ejercicio de 2026/);
  });

  it('con solo el mes 13 cerrado no repite «cierre… cerrado»', async () => {
    await armada();
    e.periodos.poner(2026, 13, 'cerrado');

    await expect(cancelar()).rejects.toThrow('el cierre del ejercicio de 2026 ya está hecho y sus saldos');
  });

  it('con un definitivo entre los cerrados, ese es el que se nombra', async () => {
    await armada();
    e.periodos.poner(2026, 2, 'definitivo');
    e.periodos.poner(2026, 3, 'cerrado');

    await expect(cancelar()).rejects.toThrow('febrero de 2026 ya es definitivo');
  });

  it('un mes cerrado anterior al del inicio no estorba, ni los abiertos', async () => {
    await armada();
    e.periodos.poner(2025, 12, 'cerrado');
    e.periodos.poner(2026, 2, 'abierto');

    await expect(cancelar()).resolves.toBe(2);
  });
});
