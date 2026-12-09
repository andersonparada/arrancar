import { describe, expect, it } from 'vitest';
import { HechoIncompleto } from '../errores-de-hechos.js';
import { ReglaDeComprobanteAsignado, ReglaDeComprobanteQuitado } from './caja-chica-comprobantes.js';
import {
  ReglaDeCajaChicaSinPartida,
  ReglaDeCambioDeMontoAnulado,
  ReglaDeFondoAbierto,
  ReglaDeFondoCerrado,
  ReglaDeMontoDelFondoCambiado,
} from './caja-chica-fondos.js';
import {
  ReglaDeArqueoAnulado,
  ReglaDeArqueoRegistrado,
  ReglaDeReposicionAnulada,
  ReglaDeReposicionRegistrada,
} from './caja-chica-reposiciones.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const fondo = { empresaId: 'e', fondoId: 'fondo-1', fecha: '2026-05-10', cuentaBancariaId: 'banco-1' };

describe('el fondo', () => {
  it('abrir lo saca del banco y lo deja en Caja chica, con el fondo como llave', () => {
    const plan = new ReglaDeFondoAbierto().planear(
      evento('caja-chica.fondo_abierto', { ...fondo, nombre: 'Finca', custodio: 'Juan', montoCentavos: 300_000 }),
    );

    expect(plan).toMatchObject({
      partida: { origen: { modulo: 'caja-chica.aperturas-de-fondo', documentoId: 'fondo-1' } },
    });
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'caja_chica', llave: 'fondo-1', debe: 300_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-1', cuentaBancariaId: 'banco-1', haber: 300_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it.each([
    ['aumento', { debe: 50_000, haber: 0 }, { debe: 0, haber: 50_000 }],
    ['disminucion', { debe: 0, haber: 50_000 }, { debe: 50_000, haber: 0 }],
  ])('un %s mueve Caja chica contra el banco', (tipo, caja, banco) => {
    const plan = new ReglaDeMontoDelFondoCambiado().planear(
      evento('caja-chica.monto_del_fondo_cambiado', { ...fondo, cambioId: 'c-1', tipo, montoCentavos: 50_000 }),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'caja_chica', ...caja },
      { rol: 'cuenta_bancaria', ...banco },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it.each([
    { tipo: 'apertura', anulacionEnBancos: 'sin_inverso', modulo: 'caja-chica.aperturas-de-fondo', id: 'fondo-1' },
    { tipo: 'aumento', anulacionEnBancos: 'con_inverso', modulo: 'caja-chica.cambios-de-monto', id: 'c-1' },
  ])('anular $tipo ($anulacionEnBancos) deshace la partida de su origen', ({ tipo, anulacionEnBancos, modulo, id }) => {
    const plan = new ReglaDeCambioDeMontoAnulado().planear(
      evento('caja-chica.cambio_de_monto_anulado', { ...fondo, cambioId: 'c-1', tipo, anulacionEnBancos }),
    );

    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: {
        origen: { modulo, documentoId: id },
        cancelacion:
          anulacionEnBancos === 'sin_inverso' ? { forma: 'cancelar', sinVeto: false } : { forma: 'reversar' },
      },
    });
  });

  it('cerrar devuelve al banco lo depositado; sin depósito no hay partida', () => {
    const regla = new ReglaDeFondoCerrado();
    const cierre = { ...fondo, motivo: 'Ya no se usa', reposicionCompensada: null };

    const plan = regla.planear(evento('caja-chica.fondo_cerrado', { ...cierre, depositoCentavos: 120_000 }));

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuenta_bancaria', llave: 'banco-1', debe: 120_000 },
      { rol: 'caja_chica', llave: 'fondo-1', haber: 120_000 },
    ]);
    expect(regla.planear(evento('caja-chica.fondo_cerrado', { ...cierre, depositoCentavos: 0 }))).toEqual({
      tipo: 'sin_partida',
      fechaDelHecho: '2026-05-10',
    });
    expect(() =>
      regla.planear(evento('caja-chica.fondo_cerrado', { ...cierre, depositoCentavos: 5, cuentaBancariaId: null })),
    ).toThrow(HechoIncompleto);
  });

  it('cambiar el custodio y resolver un documento anulado no llevan partida', () => {
    const plan = new ReglaDeCajaChicaSinPartida().planear(evento('caja-chica.custodio_cambiado', fondo));

    expect(plan).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-05-10' });
  });
});

const comprobante = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  fondoId: 'fondo-1',
  comprobanteId: 'comp-1',
  clase: 'documento',
  documentoDeCompraId: 'doc-1',
  fecha: '2026-05-10',
  montoCentavos: 112_000,
  montoRetenidoCentavos: 0,
  resta: false,
  conceptoDeGastoId: null,
  deducible: true,
  conActivoFijo: false,
  ...cambios,
});

describe('los comprobantes (V-2: el gasto se reconoce al asignar)', () => {
  const asignar = (cambios?: Record<string, unknown>) =>
    new ReglaDeComprobanteAsignado().planear(evento('caja-chica.comprobante_asignado', comprobante(cambios)));

  it('un documento baja «documentos por asignar» contra el efectivo del fondo', () => {
    const plan = asignar();

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'documentos_por_asignar', debe: 112_000 },
      { rol: 'caja_chica', llave: 'fondo-1', haber: 112_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('una nota de crédito lleva las líneas al revés', () => {
    expect(lineasDe(asignar({ resta: true }))).toMatchObject([
      { rol: 'caja_chica', debe: 112_000 },
      { rol: 'documentos_por_asignar', haber: 112_000 },
    ]);
  });

  it('un vale de gasto lleva su gasto al concepto, y sin concepto a las pérdidas no deducibles', () => {
    const conConcepto = asignar({ clase: 'vale_de_gasto', conceptoDeGastoId: 'concepto-1', documentoDeCompraId: null });
    const sinConcepto = asignar({ clase: 'vale_de_gasto', documentoDeCompraId: null });

    expect(lineasDe(conConcepto)[0]).toMatchObject({
      rol: 'gasto_por_concepto',
      llave: 'concepto-1',
      alternativa: { rol: 'perdidas_no_deducibles' },
      debe: 112_000,
    });
    expect(lineasDe(sinConcepto)[0]).toMatchObject({ rol: 'perdidas_no_deducibles', debe: 112_000 });
  });

  it('un vale que resta es un evento incompleto, y un monto en cero no lleva partida', () => {
    expect(() => asignar({ clase: 'vale_de_gasto', resta: true })).toThrow(HechoIncompleto);
    expect(asignar({ montoCentavos: 0 })).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-05-10' });
  });

  it.each(['devuelto_a_la_bandeja', 'anulado'])(
    'quitar un comprobante (%s) cancela su asignación sin vetar',
    (motivo) => {
      const plan = new ReglaDeComprobanteQuitado().planear(
        evento('caja-chica.comprobante_quitado', { ...comprobante(), motivo }),
      );

      expect(plan).toMatchObject({
        tipo: 'cancelacion',
        cancelacion: {
          origen: { modulo: 'caja-chica.comprobantes', documentoId: 'comp-1' },
          cancelacion: { forma: 'cancelar', sinVeto: true },
        },
      });
    },
  );
});

describe('reponer y arquear', () => {
  it('reponer sube Caja chica y baja el banco', () => {
    const plan = new ReglaDeReposicionRegistrada().planear(
      evento('caja-chica.reposicion_registrada', { ...fondo, reposicionId: 'r-1', numero: 3, montoCentavos: 90_000 }),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'caja_chica', llave: 'fondo-1', debe: 90_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-1', haber: 90_000 },
    ]);
  });

  it('anular una reposición usa la fecha de la anulación y la forma que dijo Bancos', () => {
    const plan = new ReglaDeReposicionAnulada().planear(
      evento('caja-chica.reposicion_anulada', {
        ...fondo,
        reposicionId: 'r-1',
        numero: 3,
        fechaDeAnulacion: '2026-05-20',
        anulacionEnBancos: 'sin_inverso',
      }),
    );

    expect(plan).toMatchObject({
      cancelacion: { fechaDelHecho: '2026-05-20', cancelacion: { forma: 'cancelar', sinVeto: false } },
    });
  });

  const arqueo = (diferenciaCentavos: number, destinoDelFaltante: string | null = null) =>
    new ReglaDeArqueoRegistrado().planear(
      evento('caja-chica.arqueo_registrado', {
        ...fondo,
        arqueoId: 'a-1',
        numero: 1,
        diferenciaCentavos,
        destinoDelFaltante,
      }),
    );

  it.each([
    ['perdida', 'perdidas_no_deducibles'],
    ['cobrar_al_custodio', 'cuentas_por_cobrar_a_empleados'],
  ])('un faltante con destino %s va a %s contra Caja chica', (destino, rol) => {
    const plan = arqueo(-20_000, destino);

    expect(lineasDe(plan)).toMatchObject([
      { rol, debe: 20_000 },
      { rol: 'caja_chica', llave: 'fondo-1', haber: 20_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('un sobrante va de Caja chica a otros ingresos; sin diferencia no hay partida; un faltante sin destino falla', () => {
    expect(lineasDe(arqueo(5_000))).toMatchObject([
      { rol: 'caja_chica', debe: 5_000 },
      { rol: 'otros_ingresos', haber: 5_000 },
    ]);
    expect(arqueo(0)).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-05-10' });
    expect(() => arqueo(-100)).toThrow(HechoIncompleto);
  });

  it('anular un arqueo cancela su partida sin vetar', () => {
    const plan = new ReglaDeArqueoAnulado().planear(
      evento('caja-chica.arqueo_anulado', { ...fondo, arqueoId: 'a-1', numero: 1, fechaDeAnulacion: '2026-05-12' }),
    );

    expect(plan).toMatchObject({
      cancelacion: {
        fechaDelHecho: '2026-05-12',
        origen: { modulo: 'caja-chica.arqueos', documentoId: 'a-1' },
        cancelacion: { forma: 'cancelar', sinVeto: true },
      },
    });
  });
});
