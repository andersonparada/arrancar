/** El escenario del costo asignado de Cultivos a Contabilidad: cuentas, enlaces y los eventos de los que depende. */
import { armarEscenarioDeHechos, datosDeFactura, eventoRegistrado } from './escenario-de-hechos.soporte.js';

export async function armarEscenarioDeCostoAsignado() {
  const e = await armarEscenarioDeHechos();
  const crear = async (codigo: string, nombre: string) => (await e.crearDetalle({ codigo, nombre })).id;
  const cuentas = {
    enProceso: await crear('1.4', 'Cultivos en proceso'),
    otrosIngresos: await crear('1.6', 'Otros ingresos'),
    transitoria: await crear('1.8', 'Apertura por regularizar'),
    ivaNoAcreditable: await crear('1.9', 'IVA no acreditable'),
  };
  e.enlaces.enlazar('cultivos_en_proceso', cuentas.enProceso, 'maiz');
  e.enlaces.enlazar('otros_ingresos', cuentas.otrosIngresos);
  e.enlaces.enlazar('apertura_por_regularizar', cuentas.transitoria);
  e.enlaces.enlazar('iva_no_acreditable', cuentas.ivaNoAcreditable);
  e.enlaces.enlazar('cuenta_bancaria', e.banco.id, 'banco-1');
  e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.gasto.id, 'concepto-1');

  /** La apertura se armó antes o después de que ocurrieran los eventos (el 2026-05-04). */
  const armarAperturaEn = async (fecha: string) =>
    (await e.inicios.obtener())!.marcarIniciada({ en: new Date(fecha), por: 'u', modulos: [] });

  /** El Haber (cuenta y monto) de la partida vigente del costo asignado. */
  const haberDelCosto = (): Array<[string, number]> => {
    const vigentes = e
      .partidasAutomaticas()
      .filter((p) => p.instantanea().origenModulo === 'cultivos.asignaciones' && p.instantanea().reversaDeId === null);
    return vigentes[vigentes.length - 1]!.lineas.filter((l) => l.haber > 0).map((l) => [l.cuentaId, l.haber]);
  };

  return { e, cuentas, armarAperturaEn, haberDelCosto };
}

/** La compra cuyo costo se asigna: su IVA es todo no acreditable, como dice `asignado`. */
const lineasConIvaNoAcreditable = () => [{ ...datosDeFactura().lineas[0]!, ivaNoAcreditableCentavos: 12_000 }];

export const factura = (cambios: Record<string, unknown> = {}) =>
  eventoRegistrado(
    'libro-de-compras.documento_registrado',
    datosDeFactura({ lineas: lineasConIvaNoAcreditable(), ...cambios }),
    2,
  );

export const nota = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  movimientoId: 'mov-1',
  cuentaBancariaId: 'banco-1',
  tipo: 'debito',
  fecha: '2026-03-10',
  montoCentavos: 112_000,
  conceptos: [
    { conceptoId: 'concepto-1', claveDeSistema: null, actividadDeFlujo: 'operacion', montoCentavos: 112_000 },
  ],
  marcadoParaCuentasPorPagar: false,
  interesBrutoCentavos: null,
  isrRetenidoCentavos: null,
  beneficiario: null,
  numero: 5,
  chequeId: null,
  transferenciaId: null,
  ...cambios,
});

export const movimiento = (cambios?: Record<string, unknown>) =>
  eventoRegistrado('bancos.movimiento_registrado', nota(cambios));

export const asignado = (cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('cultivos.costo_asignado', {
    ...{ empresaId: 'e', localidadId: 'loc-1', cicloId: 'ciclo-1', cultivoId: 'maiz', claseDeCiclo: 'anual' },
    ...{ fecha: '2026-05-10', asignacionId: 'asig-1', origen: 'linea_de_compra', origenDocumentoId: 'doc-1' },
    ...{ conceptoDeGastoId: 'concepto-1', conceptoBancarioId: null, aBolsa: false },
    ...{ montoCentavos: 112_000, baseCentavos: 100_000, ivaNoAcreditableCentavos: 12_000 },
    ...cambios,
  });

export const delMovimiento = (cambios: Record<string, unknown> = {}) =>
  asignado({
    ...{ origen: 'movimiento_bancario', origenDocumentoId: 'mov-1', conceptoDeGastoId: null },
    ...{ conceptoBancarioId: 'concepto-1', baseCentavos: 112_000, ivaNoAcreditableCentavos: 0 },
    ...cambios,
  });
