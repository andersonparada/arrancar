import { beforeEach, describe, expect, it } from 'vitest';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import {
  armarEscenarioDeHechos,
  datosDeFactura,
  eventoRegistrado,
  operador,
} from '../../../pruebas/escenario-de-hechos.soporte.js';

/** CT-ORI-g: lo que sale de la puente de compras de activos al descartar, devolver o capitalizar. */
let e: Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let cuentas: Record<'puente' | 'transitoria' | 'ajustes' | 'activo' | 'importacion', string>;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  const crear = async (codigo: string, nombre: string) => (await e.crearDetalle({ codigo, nombre })).id;
  const ids = {
    puente: await crear('1.8', 'Compras de activos por capitalizar'),
    transitoria: await crear('1.9', 'Apertura por regularizar'),
    ajustes: e.cuentasDeHechos.reversa.id,
    activo: await crear('1.6', 'Vehículos'),
    importacion: await crear('1.4', 'Proveedores del exterior'),
  };
  e.enlaces.enlazar('puente_compras_de_activos', ids.puente);
  e.enlaces.enlazar('apertura_por_regularizar', ids.transitoria);
  e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', e.cuentasDeHechos.reversa.id);
  e.enlaces.enlazar('activo_fijo', ids.activo, 'clase-1');
  e.enlaces.enlazar('costos_manuales_de_activos', ids.importacion, 'importacion');
  cuentas = Object.fromEntries(Object.entries(ids).map(([nombre, id]) => [nombre, id])) as typeof cuentas;
});

let numero = 0;
const avisar = async (...eventos: EventoRegistrado[]) => {
  await e.avisar(...eventos.map((evento) => Object.assign(evento, { numero: ++numero })));
};

const factura = () => {
  const datos = datosDeFactura();
  return eventoRegistrado(
    'libro-de-compras.documento_registrado',
    { ...datos, tieneActivoFijo: true, lineas: [{ ...datos.lineas[0]!, id: 'linea-1', esActivoFijo: true }] },
    3,
  );
};

const compra = {
  documentoId: 'doc-1',
  lineaId: 'linea-1',
  conceptoDeCompraId: 'concepto-1',
  esNotaDeCredito: false,
  enPuente: true,
  costoCentavos: 100_000,
  ivaNoAcreditableCentavos: 0,
  emisionDeLaFacturaAfectada: null,
};

const descarte = (cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('activos-fijos.linea_descartada', {
    ...compra,
    empresaId: operador.empresaId,
    descarteId: 'descarte-1',
    fecha: '2026-03-20',
    causa: 'gasto',
    conceptoDeGastoId: 'concepto-1',
    descartadaEn: null,
    ...cambios,
  });

const devolucion = () =>
  eventoRegistrado('activos-fijos.linea_devuelta', {
    ...compra,
    empresaId: operador.empresaId,
    descarteId: 'descarte-1',
    fecha: '2026-03-25',
  });

/** Lo que queda en cada cuenta (Debe menos Haber) después de todas las partidas automáticas. */
const saldo = (cuentaId: string) =>
  e
    .partidasAutomaticas()
    .flatMap((partida) => partida.instantanea().lineas)
    .filter((linea) => linea.cuentaId === cuentaId)
    .reduce((suma, linea) => suma + linea.debe - linea.haber, 0);

describe('una línea descartada de la puente', () => {
  it('pasa a gasto y al devolverla vuelve a la puente', async () => {
    await avisar(factura(), descarte());

    expect(saldo(cuentas.puente)).toBe(0);
    expect(saldo(e.cuentasDeHechos.gasto.id)).toBe(100_000);

    await avisar(devolucion());

    expect(saldo(cuentas.puente)).toBe(100_000);
    expect(saldo(e.cuentasDeHechos.gasto.id)).toBe(0);
  });

  it('«ya está en los saldos iniciales» va contra la apertura por regularizar', async () => {
    await avisar(factura(), descarte({ causa: 'saldos_iniciales', conceptoDeGastoId: null }));

    expect(saldo(cuentas.puente)).toBe(0);
    expect(saldo(cuentas.transitoria)).toBe(100_000);
  });

  it('de una compra de otro ejercicio va a ajustes, y su vuelta la deshace', async () => {
    await avisar(factura(), descarte({ fecha: '2027-01-15' }));

    expect(saldo(cuentas.ajustes)).toBe(100_000);
    expect(saldo(e.cuentasDeHechos.gasto.id)).toBe(0);

    await avisar(devolucion());

    expect(saldo(cuentas.puente)).toBe(100_000);
    expect(saldo(cuentas.ajustes)).toBe(0);
  });

  it('sin concepto queda con error hasta que se completa', async () => {
    const sinConcepto = descarte({ conceptoDeGastoId: null });
    await avisar(factura(), sinConcepto);
    expect(e.hechos.de(sinConcepto.id)).toMatchObject({
      estado: 'con_error',
      errorCodigo: 'concepto_de_gasto_pendiente',
    });

    await avisar(
      eventoRegistrado('activos-fijos.concepto_de_gasto_completado', {
        empresaId: operador.empresaId,
        fecha: '2026-03-22',
        conceptoDeGastoId: 'concepto-1',
        salidaId: 'descarte-1',
        tipo: 'descarte',
        salida: { evento: 'activos-fijos.linea_descartada', llave: 'descarteId', valor: 'descarte-1' },
      }),
    );

    expect(e.hechos.de(sinConcepto.id)!.estado).toBe('contabilizado');
    expect(saldo(cuentas.puente)).toBe(0);
  });

  it('devuelta antes de decir a qué gasto iba: ninguna de las dos lleva partida', async () => {
    const sinConcepto = descarte({ conceptoDeGastoId: null });
    const vuelta = devolucion();
    await avisar(factura(), sinConcepto, vuelta);
    await e.reprocesar();

    expect(e.hechos.de(sinConcepto.id)!.estado).toBe('sin_partida');
    expect(e.hechos.de(vuelta.id)!.estado).toBe('sin_partida');
    expect(saldo(cuentas.puente)).toBe(100_000);
  });
});

const costo = (cambios: Record<string, unknown> = {}) => ({
  costoId: 'costo-1',
  origen: 'manual',
  claseDeCosto: 'precio',
  documentoDeCompraId: null,
  lineaDeDocumentoId: null,
  montoCentavos: 50_000,
  aplicaAlLibroFiscal: true,
  noEsEdificacion: false,
  compra: null,
  conceptoDeGastoId: null as string | null,
  contrapartida: 'importacion',
  clasificacionId: 'costo-1',
  ...cambios,
});

const capitalizado = (tipoDeRegistro: string, costos: ReturnType<typeof costo>[]) =>
  eventoRegistrado(
    'activos-fijos.activo_capitalizado',
    {
      empresaId: operador.empresaId,
      activoId: 'activo-1',
      claseId: 'clase-1',
      tipoDeRegistro,
      enConstruccion: false,
      esReclasificacion: false,
      fecha: '2026-03-21',
      costos,
    },
    2,
  );

const deLaLinea = () =>
  costo({ costoId: 'costo-2', origen: 'linea_de_compra', montoCentavos: 100_000, compra, contrapartida: null });

describe('los costos de un activo', () => {
  it('lo comprado sale de la puente y lo manual abona su procedencia', async () => {
    await avisar(factura(), capitalizado('activo', [deLaLinea(), costo()]));

    expect(saldo(cuentas.activo)).toBe(150_000);
    expect(saldo(cuentas.puente)).toBe(0);
    expect(saldo(cuentas.importacion)).toBe(-50_000);
  });

  it('en un bien de control la compra va al gasto de su concepto', async () => {
    const linea = { ...deLaLinea(), conceptoDeGastoId: 'concepto-1', clasificacionId: 'costo-2' };

    await avisar(factura(), capitalizado('bien_de_control', [linea]));

    expect(saldo(cuentas.puente)).toBe(0);
    expect(saldo(e.cuentasDeHechos.gasto.id)).toBe(100_000);
    expect(saldo(cuentas.activo)).toBe(0);
  });
});
