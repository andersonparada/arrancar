import type { DatosComunes, RenglonDeEvento } from '../../../../core/contratos/inventarios.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { EventoParaRegla, LineaPlanificada, PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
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

/** El Haber de la recepción: el puente, o el gasto que la compra ya había reconocido. */
function haberDeLaCompra(renglon: RenglonDeEvento, evento: EventoParaRegla): LineaPlanificada {
  if (renglon.lineaEnPuente) return alPuente(renglon.costoCentavos);
  return { ...gastoDelConcepto(renglon.conceptoDeGastoId, evento), debe: 0, haber: renglon.costoCentavos };
}

/**
 * Lo que la compra había llevado a gasto se saca según dónde quedó ese gasto (regla A/B/C). Las listas llevan todo el
 * Haber, también lo del puente, porque quien resuelve el origen lo reemplaza entero.
 */
function segunLaCompra(datos: DatosDeEntrada, haber: LineaPlanificada[]): PartidaPlanificada['segunElOrigen'] {
  if (!datos.documentoDeCompraId || haber.every(({ rol }) => rol === 'puente_compras_de_inventario')) return undefined;
  const cambiandoElGasto = (rol: RolDeCuenta) =>
    haber.map((linea) => (linea.rol === 'puente_compras_de_inventario' ? linea : { rol, debe: 0, haber: linea.haber }));
  return {
    origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: datos.documentoDeCompraId },
    ejercicioAnterior: cambiandoElGasto('otros_ingresos'),
    recogidoPorLaApertura: cambiandoElGasto('apertura_por_regularizar'),
  };
}

/** Lo que respalda la cuenta de una entrada sin compra cuando la empresa no le ha enlazado la suya. */
function alternativaDe(causa: string, tipo: string): LineaPlanificada['alternativa'] {
  if (causa === 'donacion_recibida') return { rol: 'otros_ingresos' };
  if (causa === 'existencia_inicial') return { rol: 'costo_de_ventas', llave: tipo };
  if (causa === 'otra' || causa === 'compra_sin_factura') return { rol: 'puente_compras_de_inventario' };
  return undefined;
}

export function entradaSinCompra(causa: string, tipo: string, monto: number): LineaPlanificada {
  const alternativa = alternativaDe(causa, tipo);
  return { rol: 'entradas_sin_compra', llave: causa, soloLlavePropia: true, alternativa, debe: 0, haber: monto };
}

/** Entró mercadería: la recepción de una compra o una entrada manual según su causa. */
export class ReglaDeEntradaDeInventario extends ReglaDeInventarios<DatosDeEntrada> {
  readonly nombres = ['inventarios.entrada_registrada'] as const;

  protected planearDatos(datos: DatosDeEntrada, { evento }: { evento: EventoParaRegla }): PlanDeHecho {
    const esCompra = datos.causa === 'compra';
    const debe = datos.renglones.map((r) => inventario(tipoDe(r.tipoDeInventario, evento), { debe: r.costoCentavos }));
    const haber = datos.renglones.map((r) =>
      esCompra ? haberDeLaCompra(r, evento) : entradaSinCompra(datos.causa, r.tipoDeInventario, r.costoCentavos),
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

/** La devolución baja el inventario; el valor que queda sin existencia va a costo de ventas. */
function lineasDeLaDevolucion(renglon: RenglonDeEvento, evento: EventoParaRegla): LineaPlanificada[] {
  const { costoCentavos, residuoCentavos = 0 } = renglon;
  const tipo = tipoDe(renglon.tipoDeInventario, evento);
  const cuenta = renglon.lineaEnPuente
    ? { rol: 'puente_compras_de_inventario' as const }
    : gastoDelConcepto(renglon.conceptoDeGastoId, evento);
  const residuo = residuoCentavos >= 0 ? { debe: residuoCentavos } : { haber: -residuoCentavos };
  return [
    { ...cuenta, debe: costoCentavos, haber: 0 },
    costoDeVentas(tipo, residuo),
    inventario(tipo, { haber: costoCentavos + residuoCentavos }),
  ];
}

export class ReglaDeDevolucionAProveedor extends ReglaDeInventarios<DatosComunes> {
  readonly nombres = ['inventarios.devolucion_a_proveedor'] as const;

  protected planearDatos(datos: DatosComunes, { evento }: { evento: EventoParaRegla }): PlanDeHecho {
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe(`Devolución a proveedor ${datos.numero}`),
      origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
      lineas: datos.renglones.flatMap((renglon) => lineasDeLaDevolucion(renglon, evento)),
    });
  }
}
