import type { DatosComunes, RenglonDeEvento } from '../../../../core/contratos/inventarios.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { EventoParaRegla, LineaPlanificada, PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { RECUPERACION_DE_COSTOS } from './recuperacion-de-costos.js';
import { glosaDe } from './glosas.js';
import {
  costoDeVentas,
  gastoDelConcepto,
  inventario,
  ORIGENES_DE_INVENTARIOS,
  planDePartida,
  ReglaDeInventarios,
  tipoDe,
} from './inventarios-comunes.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './libro-de-compras-registrado.js';

type DatosDeEntrada = DatosComunes & { documentoDeCompraId: string | null; causa: string };

const alPuente = (monto: number): LineaPlanificada => ({
  rol: 'puente_compras_de_inventario',
  debe: 0,
  haber: monto,
});

export type Cargo = (renglon: RenglonDeEvento, evento: EventoParaRegla) => LineaPlanificada[];
type Lado = 'debe' | 'haber';

const enLado = (lado: Lado, monto: number) => (lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });

/** El costo de un renglón que no está en el puente, con su IVA no acreditable aparte, como lo cargó o abonó el libro. */
export function partesDelGasto(
  renglon: RenglonDeEvento,
  { lado, cuenta }: { lado: Lado; cuenta: Omit<LineaPlanificada, 'debe' | 'haber'> },
): LineaPlanificada[] {
  const { costoCentavos, ivaNoAcreditableCentavos: iva = 0 } = renglon;
  const gasto = { ...cuenta, ...enLado(lado, costoCentavos - iva) };
  if (iva === 0) return [gasto];
  return [gasto, { rol: 'iva_no_acreditable', ...enLado(lado, iva), alternativa: cuenta }];
}

/** El Haber de la recepción: el puente, o el gasto que la compra ya había reconocido. */
function haberDeLaCompra(renglon: RenglonDeEvento, evento: EventoParaRegla): LineaPlanificada[] {
  if (renglon.lineaEnPuente) return [alPuente(renglon.costoCentavos)];
  return partesDelGasto(renglon, { lado: 'haber', cuenta: gastoDelConcepto(renglon.conceptoDeGastoId, evento) });
}

/**
 * Lo que la compra había llevado a gasto se saca según dónde quedó ese gasto (regla A/B/C). Las listas llevan todo el
 * Haber, también lo del puente, porque quien resuelve el origen lo reemplaza entero.
 */
export function segunLaCompra(
  datos: Pick<DatosDeEntrada, 'documentoDeCompraId'>,
  haber: LineaPlanificada[],
): PartidaPlanificada['segunElOrigen'] {
  if (!datos.documentoDeCompraId || haber.every(({ rol }) => rol === 'puente_compras_de_inventario')) return undefined;
  const cambiandoElGasto = (cuenta: { rol: RolDeCuenta; llave?: string }) =>
    haber.map((linea) =>
      linea.rol === 'puente_compras_de_inventario' ? linea : { ...cuenta, debe: 0, haber: linea.haber },
    );
  return {
    origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: datos.documentoDeCompraId },
    ejercicioAnterior: cambiandoElGasto(RECUPERACION_DE_COSTOS),
    recogidoPorLaApertura: cambiandoElGasto({ rol: 'apertura_por_regularizar' }),
  };
}

/** Lo que respalda la cuenta de una entrada sin compra cuando la empresa no le ha enlazado la suya. */
function alternativaDe(causa: string): LineaPlanificada['alternativa'] {
  if (causa === 'donacion_recibida') return { rol: 'otros_ingresos' };
  if (causa === 'existencia_inicial') return { rol: 'apertura_por_regularizar' };
  if (causa === 'otra' || causa === 'compra_sin_factura') return { rol: 'puente_compras_de_inventario' };
  return undefined;
}

export function entradaSinCompra(causa: string, monto: number): LineaPlanificada {
  const alternativa = alternativaDe(causa);
  return { rol: 'entradas_sin_compra', llave: causa, soloLlavePropia: true, alternativa, debe: 0, haber: monto };
}

/** Entró mercadería: la recepción de una compra o una entrada manual según su causa. */
export class ReglaDeEntradaDeInventario extends ReglaDeInventarios<DatosDeEntrada> {
  readonly nombres = ['inventarios.entrada_registrada'] as const;

  protected planearDatos(datos: DatosDeEntrada, { evento }: { evento: EventoParaRegla }): PlanDeHecho {
    const esCompra = datos.causa === 'compra';
    const debe = datos.renglones.map((r) => inventario(tipoDe(r.tipoDeInventario, evento), { debe: r.costoCentavos }));
    const haber = datos.renglones.flatMap((r) =>
      esCompra ? haberDeLaCompra(r, evento) : [entradaSinCompra(datos.causa, r.costoCentavos)],
    );
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe(`${esCompra ? 'Recepción de compra' : 'Entrada de inventario'} ${datos.numero}`),
      origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
      lineas: [...debe, ...haber],
      segunElOrigen: esCompra ? segunLaCompra(datos, haber) : undefined,
    });
  }
}

const alGasto: Cargo = (renglon, evento) =>
  partesDelGasto(renglon, { lado: 'debe', cuenta: gastoDelConcepto(renglon.conceptoDeGastoId, evento) });

/** La nota corrigió una factura de un ejercicio cerrado: lo que abonó fue otros ingresos. */
const aOtrosIngresos: Cargo = (renglon) => partesDelGasto(renglon, { lado: 'debe', cuenta: RECUPERACION_DE_COSTOS });

/** La nota es de un ejercicio anterior: todo, también el IVA no acreditable, va al gasto del concepto. */
const alGastoEntero: Cargo = (renglon, evento) => [
  { ...gastoDelConcepto(renglon.conceptoDeGastoId, evento), ...enLado('debe', renglon.costoCentavos) },
];

const aLaApertura: Cargo = (renglon) => [{ rol: 'apertura_por_regularizar', ...enLado('debe', renglon.costoCentavos) }];

/** La devolución baja el inventario; el valor que queda sin existencia va a costo de ventas. */
function lineasDeLaDevolucion(
  renglon: RenglonDeEvento,
  { evento, cargo }: { evento: EventoParaRegla; cargo: Cargo },
): LineaPlanificada[] {
  const { costoCentavos, residuoCentavos = 0 } = renglon;
  const tipo = tipoDe(renglon.tipoDeInventario, evento);
  const delCosto = renglon.lineaEnPuente
    ? [{ rol: 'puente_compras_de_inventario' as const, ...enLado('debe', costoCentavos) }]
    : cargo(renglon, evento);
  const residuo = residuoCentavos >= 0 ? { debe: residuoCentavos } : { haber: -residuoCentavos };
  return [...delCosto, costoDeVentas(tipo, residuo), inventario(tipo, { haber: costoCentavos + residuoCentavos })];
}

/**
 * Sin la marca, la nota abonó el gasto y no el puente: quien la sigue en bodega carga esas mismas cuentas, según dónde
 * quedó la nota (C-3). `debeCon` da el Debe completo con cada forma de cargar el renglón.
 */
export function segunLaNota(
  documentoId: string,
  debeCon: (cargo: Cargo) => LineaPlanificada[],
): PartidaPlanificada['segunElOrigen'] {
  return {
    lado: 'debe',
    origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId },
    siElOrigenAbono: { ...RECUPERACION_DE_COSTOS, lineas: debeCon(aOtrosIngresos) },
    avisoDeEjercicioAnterior: 'nota_de_ejercicio_anterior',
    ejercicioAnterior: debeCon(alGastoEntero),
    recogidoPorLaApertura: debeCon(aLaApertura),
  };
}

function segunLaNotaDeLaDevolucion(datos: DatosDeDevolucion, evento: EventoParaRegla) {
  const { documentoDeCompraId: documentoId, renglones } = datos;
  if (!documentoId || renglones.every(({ lineaEnPuente }) => lineaEnPuente)) return undefined;
  return segunLaNota(documentoId, (cargo) =>
    renglones.flatMap((renglon) => lineasDeLaDevolucion(renglon, { evento, cargo })).filter((linea) => linea.debe > 0),
  );
}

type DatosDeDevolucion = DatosComunes & { documentoDeCompraId: string | null };

export class ReglaDeDevolucionAProveedor extends ReglaDeInventarios<DatosDeDevolucion> {
  readonly nombres = ['inventarios.devolucion_a_proveedor'] as const;

  protected planearDatos(datos: DatosDeDevolucion, { evento }: { evento: EventoParaRegla }): PlanDeHecho {
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe(`Devolución a proveedor ${datos.numero}`),
      origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
      lineas: datos.renglones.flatMap((renglon) => lineasDeLaDevolucion(renglon, { evento, cargo: alGasto })),
      segunElOrigen: segunLaNotaDeLaDevolucion(datos, evento),
    });
  }
}
