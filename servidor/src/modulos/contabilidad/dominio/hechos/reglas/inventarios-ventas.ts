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

export const CODIGO_DE_VENTA_EN_ESPERA = 'regla_de_venta_pendiente';
/** El paso de Ventas la activa (VCJ-12): con ella, el costo de lo vendido se asienta. */
export const REGLA_DE_VENTA_ACTIVA: boolean = false;
export const DETALLE_DE_LA_VENTA =
  'El costo de ventas se asienta junto con el ingreso de la venta; este hecho espera a que esa regla esté activa.';

type Hecho = { evento: EventoParaRegla };

/**
 * La partida completa, pero sin asentar: el costo no se reconoce antes que el ingreso. Activar la regla de venta es
 * cambiar `en_espera` por `partida`.
 */
function enEspera(partida: PartidaPlanificada): PlanDeHecho {
  if (!hayMonto(partida.lineas)) return { tipo: 'sin_partida', fechaDelHecho: partida.fechaDelHecho };
  if (REGLA_DE_VENTA_ACTIVA) return { tipo: 'partida', partida };
  return { tipo: 'en_espera', codigo: CODIGO_DE_VENTA_EN_ESPERA, detalle: DETALLE_DE_LA_VENTA, partidas: [partida] };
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
    return enEspera({ fechaDelHecho: datos.fecha, glosa, origen: origenDe(datos.documentoId), lineas });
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
    return enEspera({ fechaDelHecho: datos.fecha, glosa, origen: origenDe(datos.documentoId), lineas });
  }
}
