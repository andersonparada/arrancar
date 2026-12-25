import type {
  DatosDeDevolucionDeVenta,
  DatosDeSalidaPorVenta,
} from '../../../../core/contratos/inventarios-contabilidad.contratos.js';
import type { EventoParaRegla, PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import {
  costoDeVentas,
  hayMonto,
  inventario,
  ORIGENES_DE_INVENTARIOS,
  ReglaDeInventarios,
  tipoDe,
} from './inventarios-comunes.js';

type Hecho = { evento: EventoParaRegla };

function planDe(partida: PartidaPlanificada): PlanDeHecho {
  if (!hayMonto(partida.lineas)) return { tipo: 'sin_partida', fechaDelHecho: partida.fechaDelHecho };
  return { tipo: 'partida', partida };
}

const origenDe = (documentoId: string) => ({ modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId });

export class ReglaDeSalidaPorVenta extends ReglaDeInventarios<DatosDeSalidaPorVenta> {
  readonly nombres = ['inventarios.salida_por_venta'] as const;
  protected override readonly version = 1;

  protected planearDatos(datos: DatosDeSalidaPorVenta, { evento }: Hecho): PlanDeHecho {
    const lineas = datos.renglones.flatMap(({ tipoDeInventario, costoCentavos }) => {
      const tipo = tipoDe(tipoDeInventario, evento);
      return [costoDeVentas(tipo, { debe: costoCentavos }), inventario(tipo, { haber: costoCentavos })];
    });
    const glosa = glosaDe(`Costo de venta ${datos.numero}`);
    return planDe({ fechaDelHecho: datos.fecha, glosa, origen: origenDe(datos.documentoId), lineas });
  }
}

/** El inventario vuelve con su tipo de hoy y el costo de ventas se acredita con el de la salida (C-1). */
export class ReglaDeDevolucionDeVenta extends ReglaDeInventarios<DatosDeDevolucionDeVenta> {
  readonly nombres = ['inventarios.devolucion_de_venta'] as const;
  protected override readonly version = 1;

  protected planearDatos(datos: DatosDeDevolucionDeVenta, { evento }: Hecho): PlanDeHecho {
    const lineas = datos.renglones.flatMap((renglon) => [
      inventario(tipoDe(renglon.tipoDeInventario, evento), { debe: renglon.costoCentavos }),
      costoDeVentas(tipoDe(renglon.tipoDeInventarioOriginal, evento), { haber: renglon.costoCentavos }),
    ]);
    const glosa = glosaDe(`Devolución de venta ${datos.numero}`);
    return planDe({ fechaDelHecho: datos.fecha, glosa, origen: origenDe(datos.documentoId), lineas });
  }
}
