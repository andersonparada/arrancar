import { describe, expect, it } from 'vitest';
import { partidaContraria } from '../../../dominio/hechos/partida-contraria.js';
import type { ContextoDeReglas, EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import { partidasDeAlta } from '../../../dominio/hechos/plan-de-hecho.js';
import { catalogoDeReglasDeContabilizacion } from '../../../dominio/hechos/reglas-de-contabilizacion.js';
import { ContrariasDeLoRecogido } from './contrarias-de-lo-recogido.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** Las filas de la sección 4 de CT-ORI-h: qué carga y qué abona quitar cada cosa que la apertura ya traía. */

const Q = 1_120_000;
const CONTEXTO = { fechaDeInicio: '2026-02-01', ejerciciosCerrados: new Set<number>() } as unknown as ContextoDeReglas;
const INFORMARON = ['cuentas-por-pagar', 'bancos', 'caja-chica', 'cuentas-por-liquidar', 'inventarios'];

const evento = (nombre: string, datos: object): EventoParaRegla => ({
  id: nombre,
  nombre,
  version: nombre.startsWith('inventarios.') ? 2 : 1,
  datos,
  ocurridoEn: new Date('2026-03-05T12:00:00Z'),
});

const planear = (uno: EventoParaRegla) => catalogoDeReglasDeContabilizacion().de(uno.nombre)!.planear(uno, CONTEXTO);

async function contrariaDe(alta: EventoParaRegla, anulacion: EventoParaRegla) {
  const plan = planear(anulacion);
  if (plan.tipo !== 'cancelacion') throw new Error('Se esperaba una cancelación.');
  const contraria = new ContrariasDeLoRecogido({} as DependenciasDeHechos).de(
    { evento: anulacion, contexto: CONTEXTO, cancelacion: plan.cancelacion, origenCorregido: null },
    { evento: alta, partidas: partidasDeAlta(planear(alta)) },
  );
  if (!contraria) throw new Error('No sabe armar la contraria.');
  const informado = { modulos: new Set(INFORMARON), destino: contraria.destino };
  const resultado = partidaContraria(await contraria.candidatas(), informado);
  if (resultado.tipo !== 'partida') throw new Error('Quedó por revisar.');
  return resultado.lineas.map(({ rol, debe, haber }) => [rol, debe - haber]);
}

const FECHA = '2026-01-10';
const comunes = { fecha: FECHA, numero: 1, proveedorId: 'prov-1', cuentaBancariaId: 'banco-1' };

const pago = (efecto: string) =>
  evento('cuentas-por-pagar.pago_registrado', {
    ...{ ...comunes, pagoId: 'p', forma: 'cheque', montoEnQuetzalesCentavos: Q },
    efecto,
  });
const pagoAnulado = (efecto: string, anulacionEnBancos: string | null) =>
  evento('cuentas-por-pagar.pago_anulado', { pagoId: 'p', fecha: FECHA, efecto, anulacionEnBancos });

const ajuste = (efecto: string) =>
  evento('cuentas-por-pagar.ajuste_registrado', {
    ...{ ...comunes, ajusteId: 'a', serie: 'A', causa: 'otra', montoEnQuetzalesCentavos: Q },
    efecto,
  });
const ajusteAnulado = evento('cuentas-por-pagar.ajuste_anulado', { ajusteId: 'a', fecha: FECHA });

const liquidado = evento('cuentas-por-pagar.retiro_liquidado', {
  ...{ ...comunes, retiroId: 'r', devueltoCentavos: Q, faltanteCentavos: 0 },
});

const comprobante = (clase: string) =>
  evento('caja-chica.comprobante_asignado', {
    ...{ comprobanteId: 'c', fondoId: 'f', fecha: FECHA, montoCentavos: Q, resta: false, conceptoDeGastoId: null },
    clase,
  });
const comprobanteQuitado = evento('caja-chica.comprobante_quitado', {
  ...{ comprobanteId: 'c', fecha: FECHA, motivo: 'anulado' },
});

const gasto = (clase: string) =>
  evento('cuentas-por-liquidar.gasto_asignado', {
    ...{ gastoId: 'g', fecha: FECHA, montoCentavos: Q, resta: false, conceptoDeGastoId: null },
    tratamientoSinDocumento: 'no_deducible',
    clase,
  });
const gastoQuitado = evento('cuentas-por-liquidar.gasto_quitado', {
  ...{ gastoId: 'g', fecha: FECHA, volvioALaBandeja: false },
});

const recepcion = (lineaEnPuente: boolean) =>
  evento('inventarios.entrada_registrada', {
    ...{ documentoId: 'i', numero: 1, fecha: FECHA, causa: 'compra', documentoDeCompraId: 'd' },
    renglones: [{ tipoDeInventario: 'suministros', costoCentavos: Q, lineaEnPuente, conceptoDeGastoId: 'con-1' }],
  });
const recepcionAnulada = evento('inventarios.documento_anulado', { documentoId: 'i', fecha: FECHA, numero: 1 });

const costosDeLote = evento('produccion.costos_actualizados', {
  ...{ actualizacionId: 'u', ordenId: 'o', numero: 1, fecha: FECHA, diferenciaCentavos: Q },
  ...{ ajusteDeLoSalido: 'segun_destino' },
  entradas: [
    {
      ...{ movimientoDeEntradaId: 'm', absorbidoCentavos: Q, aResultadosCentavos: 0, sinSalidaCentavos: 0 },
      ...{ tipoDeInventario: 'producto_terminado', tipoDeLaEntrada: 'producto_terminado', porSalida: [] },
    },
  ],
});
const costosDeshechos = evento('produccion.actualizacion_anulada', {
  ...{ actualizacionId: 'u', ordenId: 'o', fecha: FECHA },
});

type Fila = [string, EventoParaRegla, EventoParaRegla, [string, string]];

const FILAS: Fila[] = [
  ['pago con cheque', pago('banco'), pagoAnulado('banco', 'con_inverso'), ['cuenta_bancaria', 'proveedores']],
  ['pago en efectivo', pago('efectivo'), pagoAnulado('efectivo', null), ['apertura_por_regularizar', 'proveedores']],
  [
    'pago a la cuenta de apertura',
    pago('apertura'),
    pagoAnulado('apertura', null),
    ['apertura_por_regularizar', 'proveedores'],
  ],
  ['ajuste de una nota', ajuste('perdida'), ajusteAnulado, ['proveedores', 'apertura_por_regularizar']],
  ['ajuste por diferencia', ajuste('ingreso'), ajusteAnulado, ['apertura_por_regularizar', 'proveedores']],
  [
    'reintegro depositado',
    evento('cuentas-por-pagar.reintegro_registrado', {
      ...{ ...comunes, reintegroId: 'x', forma: 'deposito', montoCentavos: Q, efecto: 'banco' },
    }),
    evento('cuentas-por-pagar.reintegro_anulado', { reintegroId: 'x', fecha: FECHA, anulacionEnBancos: 'con_inverso' }),
    ['proveedores', 'cuenta_bancaria'],
  ],
  [
    'retiro de efectivo',
    evento('cuentas-por-pagar.retiro_registrado', { ...comunes, retiroId: 'r', custodio: 'Ana', montoCentavos: Q }),
    evento('cuentas-por-pagar.retiro_anulado', { retiroId: 'r', fecha: FECHA, anulacionEnBancos: 'con_inverso' }),
    ['cuenta_bancaria', 'apertura_por_regularizar'],
  ],
  [
    'retiro liquidado que se reabre',
    liquidado,
    evento('cuentas-por-pagar.retiro_reabierto', { retiroId: 'r', fecha: FECHA, anulacionEnBancos: 'con_inverso' }),
    ['apertura_por_regularizar', 'cuenta_bancaria'],
  ],
  ['comprobante con documento', comprobante('documento'), comprobanteQuitado, ['caja_chica', 'documentos_por_asignar']],
  ['vale de gasto', comprobante('vale_de_gasto'), comprobanteQuitado, ['caja_chica', 'apertura_por_regularizar']],
  ['gasto con documento', gasto('documento'), gastoQuitado, ['anticipos_por_liquidar', 'documentos_por_asignar']],
  ['gasto sin documento', gasto('sin_documento'), gastoQuitado, ['anticipos_por_liquidar', 'apertura_por_regularizar']],
  ['recepción en la puente', recepcion(true), recepcionAnulada, ['puente_compras_de_inventario', 'inventario']],
  ['puesta al día de un lote deshecha', costosDeLote, costosDeshechos, ['apertura_por_regularizar', 'inventario']],
  ['recepción llevada a gasto', recepcion(false), recepcionAnulada, ['apertura_por_regularizar', 'inventario']],
];

describe('la partida que quita lo que la apertura ya traía', () => {
  it.each(FILAS)('%s', async (...[, alta, anulacion, [carga, abona]]) => {
    const lineas = await contrariaDe(alta, anulacion);

    expect(lineas).toHaveLength(2);
    expect(lineas).toEqual(
      expect.arrayContaining([
        [carga, Q],
        [abona, -Q],
      ]),
    );
  });
});
