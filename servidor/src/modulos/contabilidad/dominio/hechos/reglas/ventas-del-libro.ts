import '../../../../core/contratos/libro-de-ventas.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  fechaDeOcurrencia,
  type EventoParaRegla,
  type FormaDeCancelacion,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { lineaDeLaNota } from './cobros-lineas.js';
import { glosaDe } from './glosas.js';
import { rolDelDineroAlCertificar } from './ventas-dinero.js';
import { planDeLaFacturaLigada } from './ventas-ligadas.js';
import { planSinRegla, type Explicacion } from './ventas-sin-regla.js';

export const RECURSO_DE_DOCUMENTOS_DE_VENTA = 'libro-de-ventas.documentos';

type Registrado = EventosDominio['libro-de-ventas.documento_registrado'];

/** Las notas que rebajan lo que el cliente debe: su partida va al revés. */
const REBAJAN: readonly string[] = ['nota_de_credito', 'nota_de_abono'];

const suma = ({ lineas }: Registrado, dato: 'baseCentavos' | 'ivaCentavos') =>
  lineas.reduce((total, linea) => total + linea[dato], 0);

/**
 * Sin cartera, lo que va a Clientes: lo que queda por cobrar y lo de banco, porque ese dinero lo asienta la nota de
 * Bancos contra Clientes (cargarlo aquí lo duplicaría). Las rebajas y devoluciones van igual, al revés.
 */
const A_CLIENTES: readonly string[] = [
  'por_cobrar_sin_cartera',
  'contado_banco',
  'rebaja_por_cobrar_sin_cartera',
  'devuelto_banco',
];

const SIN_ASENTAR_SOLO = {
  forma: 'El documento se liquidó de una forma que todavía no se registra sola.',
  recibo: 'El recibo todavía no se registra solo.',
  retencion: 'El documento lleva una retención, y con ella todavía no se registra solo.',
  incompleto: 'Lo liquidado no suma el total del documento.',
};

/** Lo que va entero a Clientes cuadra: sin retención, y lo liquidado (si algo se dijo) suma el total. */
function porQueNoCuadraConElTotal({ liquidacion = [], totalCentavos, retencionesCentavos = 0 }: Registrado) {
  if (retencionesCentavos > 0) return SIN_ASENTAR_SOLO.retencion;
  const liquidado = liquidacion.reduce((total, { montoCentavos }) => total + montoCentavos, 0);
  return liquidacion.length === 0 || liquidado === totalCentavos ? null : SIN_ASENTAR_SOLO.incompleto;
}

/** Lo cobrado en la venta sin ficha: el total, en cuentas que se conocen; con destino en la cartera no aplica. */
function porQueNoEntroEnLaVenta({ cobradoEnLaVenta, totalCentavos }: Registrado): string | null {
  if (!cobradoEnLaVenta) return null;
  const sinCuenta = cobradoEnLaVenta.some(
    ({ movimientoId, destinoDelDinero }) => !movimientoId && !rolDelDineroAlCertificar(destinoDelDinero),
  );
  if (sinCuenta) return SIN_ASENTAR_SOLO.forma;
  const cobrado = cobradoEnLaVenta.reduce((total, { montoCentavos }) => total + montoCentavos, 0);
  return cobrado === totalCentavos ? null : SIN_ASENTAR_SOLO.incompleto;
}

/** A Clientes por el total; la venta de contado sin ficha, a donde entró su dinero. */
function cargoDelDocumento(datos: Registrado, lado: Lado): LineaPlanificada[] {
  // La que reemplaza a una rechazada salda lo que quedó por regularizar: el cliente ya se había rebajado.
  if (datos.contraPorRegularizar) {
    return [{ rol: 'devoluciones_por_regularizar', ...lado(datos.totalCentavos, true) }];
  }
  if (!datos.cobradoEnLaVenta) {
    return [{ rol: 'clientes', clienteId: datos.clienteId, ...lado(datos.totalCentavos, true) }];
  }
  return datos.cobradoEnLaVenta.map(({ movimientoId, destinoDelDinero, montoCentavos }) => ({
    ...(movimientoId
      ? lineaDeLaNota(movimientoId, montoCentavos)
      : { rol: rolDelDineroAlCertificar(destinoDelDinero)! }),
    ...lado(montoCentavos, true),
  }));
}

/**
 * Un documento sin destino se asienta contra Clientes si todo lo liquidado pasa por allí y suma su total. Sin nada
 * liquidado (nadie preguntó cómo se cobró: no hay cartera) va entero, salvo que lleve retención.
 */
function porQueNoPasaPorClientes(datos: Registrado): string | null {
  const { destino, liquidacion = [], tipo } = datos;
  if (destino === 'cuentas-por-cobrar' || datos.cobradoEnLaVenta) return porQueNoEntroEnLaVenta(datos);
  if (tipo === 'recibo') return SIN_ASENTAR_SOLO.recibo;
  if (!liquidacion.every(({ clase }) => A_CLIENTES.includes(clase))) return SIN_ASENTAR_SOLO.forma;
  return porQueNoCuadraConElTotal(datos);
}

/** La venta del activo la asienta su propio registro: repetir aquí la partida duplicaría la venta. */
const DE_ACTIVO_FIJO: Explicacion = {
  porQue:
    'El documento lleva la venta de un activo fijo. Al registrar la venta en el activo, el total queda en ' +
    '«Cuentas por cobrar (otras)».',
  queHacer:
    'No repita la venta: pase ese saldo a Clientes, asiente solo lo demás que lleve el documento y márquelo como ' +
    'resuelto.',
};

/** Por qué un documento del libro todavía no tiene partida; `null` si la tiene. */
function porQueSinRegla(datos: Registrado): string | null {
  if (datos.moneda !== 'GTQ') return 'El documento está en otra moneda.';
  if (datos.tipo === 'factura_especial_recibida') return 'La factura especial todavía no se registra sola.';
  const cuadra = suma(datos, 'baseCentavos') + suma(datos, 'ivaCentavos') === datos.totalCentavos;
  return cuadra ? porQueNoPasaPorClientes(datos) : 'El documento lleva otros montos además de la base y el IVA.';
}

function sinReglaDe(datos: Registrado): Partial<Explicacion> | null {
  const porQue = porQueSinRegla(datos);
  if (porQue) return { porQue };
  return datos.tieneVentaDeActivo ? DE_ACTIVO_FIJO : null;
}

type Lado = (monto: number, alDebe: boolean) => { debe: number; haber: number };

/** Clientes por el total contra las ventas de cada concepto y el IVA débito (sin IVA, todo a las ventas). */
function lineasDelDocumento(datos: Registrado): LineaPlanificada[] {
  const porConcepto = new Map<string, number>();
  for (const { conceptoDeIngresoId, baseCentavos } of datos.lineas) {
    porConcepto.set(conceptoDeIngresoId, (porConcepto.get(conceptoDeIngresoId) ?? 0) + baseCentavos);
  }
  const abonos = [
    ...[...porConcepto].map(([llave, monto]) => ({ rol: 'ingresos_por_ventas' as const, llave, monto })),
    { rol: 'iva_debito_fiscal' as const, monto: suma(datos, 'ivaCentavos') },
  ];
  const invertido = REBAJAN.includes(datos.tipo);
  const lado: Lado = (monto, alDebe) => (alDebe !== invertido ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });
  return [
    ...cargoDelDocumento(datos, lado),
    ...abonos.map(({ monto, ...linea }) => ({ ...linea, ...lado(monto, false) })),
  ];
}

/** El documento de venta es el ingreso; lo cobrado sale aparte, de sus recibos o de la nota de Bancos. */
export class ReglaDeDocumentoDeVentaRegistrado implements ReglaDeHecho {
  readonly nombres = ['libro-de-ventas.documento_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Registrado>(evento);
    if (datos.regulariza) return planDeLaFacturaLigada(evento, datos, RECURSO_DE_DOCUMENTOS_DE_VENTA);
    const sinRegla = sinReglaDe(datos);
    if (sinRegla) return planSinRegla(evento, sinRegla);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fechaEmision,
        glosa: glosaDe(REBAJAN.includes(datos.tipo) ? 'Nota que rebaja una venta' : 'Venta con factura'),
        origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_VENTA, documentoId: datos.documentoId },
        lineas: lineasDelDocumento(datos),
        soloSiCambiaDeCuenta: true,
      },
    };
  }
}

const cancelacionDe = (
  documentoId: string,
  { fechaDelHecho, cancelacion }: { fechaDelHecho: string; cancelacion: FormaDeCancelacion },
): PlanDeHecho => ({
  tipo: 'cancelacion',
  cancelacion: {
    fechaDelHecho,
    cancelacion,
    origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_VENTA, documentoId },
    motivo: 'Documento de venta anulado en el Libro de ventas',
  },
});

/** Anular deja la partida contraria con la fecha de la anulación; eliminar, como si no hubiera existido. */
export class ReglaDeDocumentoDeVentaDeBaja implements ReglaDeHecho {
  readonly nombres = ['libro-de-ventas.documento_anulado', 'libro-de-ventas.documento_eliminado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<{ documentoId: string; fechaDeAnulacion?: string }>(evento);
    const { fechaDeAnulacion } = datos;
    return cancelacionDe(datos.documentoId, {
      fechaDelHecho: fechaDeAnulacion ?? fechaDeOcurrencia(evento),
      cancelacion: fechaDeAnulacion ? { forma: 'reversar' } : { forma: 'cancelar', sinVeto: true },
    });
  }
}
