import { armarEscenarioDeApertura, operador } from './escenario-de-apertura.soporte.js';
import { eventoRegistrado } from './escenario-de-hechos.soporte.js';

/**
 * CT-ORI-h3: lo de Bancos que recogió la apertura. La contabilidad inicia el 01/01/2026, la apertura se arma el 20/01 y
 * lo que se anula o corrige después ocurre el 05/03. Los conceptos van a la cuenta de gasto.
 */
export async function armarBancosRecogidos() {
  const e = await armarEscenarioDeApertura();
  e.enlaces.enlazar('cuenta_bancaria', e.banco.id, 'banco-1');
  e.enlaces.enlazar('cuenta_bancaria', e.caja.id, 'banco-2');
  e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.gasto.id, 'concepto-1');
  e.enlaces.enlazar('apertura_por_regularizar', e.cuentasDeHechos.rectificar.id);
  let numero = 0;

  const evento = (nombre: string, datos: object, ocurrido = '2026-03-05T12:00:00Z') => ({
    ...eventoRegistrado(nombre, datos),
    ocurridoEn: new Date(ocurrido),
    numero: ++numero,
  });

  const armar = async (en = '2026-01-20T12:00:00Z', modulos = ['bancos']) =>
    (await e.inicios.obtener())!.marcarIniciada({ en: new Date(en), por: 'u', modulos });

  /** Reabrir la carga y cerrarla otra vez: cancela las aperturas, arma con la hora nueva y reprocesa. */
  const rearmar = async () => {
    await e.cancelar.ejecutar(operador, { inicio: await e.inicio(), motivo: 'Rearme' });
    await armar('2026-04-01T12:00:00Z');
    await e.reprocesar();
  };

  const vigentes = () =>
    e
      .partidasAutomaticas()
      .map((partida) => partida.instantanea())
      .filter(({ estado }) => estado === 'contabilizada');

  /** Debe menos Haber de cada cuenta en las partidas vigentes hasta ese día: banco y transitoria. */
  const saldos = (hasta = '9999-12-31') => {
    const suma = (cuentaId: string) =>
      vigentes()
        .filter(({ fecha }) => fecha <= hasta)
        .flatMap(({ lineas }) => lineas)
        .filter((linea) => linea.cuentaId === cuentaId)
        .reduce((total, { debe, haber }) => total + debe - haber, 0);
    return {
      banco: suma(e.banco.id),
      transitoria: suma(e.cuentasDeHechos.rectificar.id),
      gasto: suma(e.cuentasDeHechos.gasto.id),
    };
  };

  return { ...e, evento, armar, rearmar, vigentes, saldos };
}

export type BancosRecogidos = Awaited<ReturnType<typeof armarBancosRecogidos>>;

/** Una nota de débito de Q1,000 del 10/12/2025 (antes del inicio contable). */
export const nota = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  movimientoId: 'mov-1',
  cuentaBancariaId: 'banco-1',
  tipo: 'debito',
  fecha: '2025-12-10',
  montoCentavos: 100_000,
  conceptos: [
    {
      conceptoId: 'concepto-1',
      claveDeSistema: null,
      actividadDeFlujo: 'operacion',
      admiteFactura: false,
      montoCentavos: (cambios.montoCentavos as number | undefined) ?? 100_000,
    },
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
