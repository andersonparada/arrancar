/**
 * Las partidas de «Me llegó»: mercadería que entra antes de su factura (`docs/modulos/planes-2026-12-28/ME-LLEGO.md`
 * §9). La diferencia de precio de una liga no se asienta aquí: llega en `costo_ajustado` contra el puente (y lo ya
 * salido, en `costo_recalculado`), así que la liga solo pasa lo recibido de «por facturar» al puente.
 */
import type { DatosComunes } from '../../../../core/contratos/inventarios.contratos.js';
import type {
  DatosDeBajaPorFacturar,
  DatosDeEntradaFacturada,
} from '../../../../core/contratos/inventarios-por-facturar.contratos.js';
import type { EventoParaRegla, LineaPlanificada, PlanDeHecho, ReglaDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import {
  cargo,
  costoDeVentas,
  inventario,
  ORIGENES_DE_INVENTARIOS,
  planDePartida,
  ReglaDeInventarios,
  tipoDe,
} from './inventarios-comunes.js';
import { lineasDelInventario, partesDe } from './inventarios-costo-ajustado.js';
import { planDeCambioDeCosto } from './inventarios-en-espera.js';

type DatosDeEntrada = DatosComunes & { proveedorId: string };
type Contexto = Parameters<ReglaDeHecho['planear']>[1];

/** Lo que se le debe al proveedor por lo que todavía no factura: un monto positivo lo baja (carga). */
const porFacturar = (proveedorId: string, monto: number): LineaPlanificada =>
  cargo({ rol: 'mercaderia_recibida_por_facturar', proveedorId }, monto);

const sumar = <T>(partes: readonly T[], de: (parte: T) => number): number =>
  partes.reduce((suma, parte) => suma + de(parte), 0);

/** Los eventos de «Me llegó» nacieron en la versión 1. */
abstract class ReglaDeLoPorFacturar<Datos> extends ReglaDeInventarios<Datos> {
  protected override readonly version = 1;
}

/** Entró mercadería sin factura: al inventario por lo estimado, por facturar a su proveedor. */
class ReglaDeEntradaPorFacturar extends ReglaDeLoPorFacturar<DatosDeEntrada> {
  readonly nombres = ['inventarios.entrada_por_facturar_registrada'] as const;

  protected planearDatos(datos: DatosDeEntrada, { evento }: { evento: EventoParaRegla }): PlanDeHecho {
    const { renglones, proveedorId } = datos;
    const debe = renglones.map((r) => inventario(tipoDe(r.tipoDeInventario, evento), { debe: r.costoCentavos }));
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe(`Mercadería recibida sin factura ${datos.numero}`),
      origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
      lineas: [...debe, porFacturar(proveedorId, -sumar(renglones, (r) => r.costoCentavos))],
    });
  }
}

/** Devuelto antes de la factura: baja lo por facturar; lo que difiera de lo que salió va a costo de ventas. */
class ReglaDeDevolucionPorFacturar extends ReglaDeLoPorFacturar<DatosDeEntrada> {
  readonly nombres = ['inventarios.devolucion_por_facturar'] as const;

  protected planearDatos(datos: DatosDeEntrada, { evento }: { evento: EventoParaRegla }): PlanDeHecho {
    const lineas = datos.renglones.flatMap(({ tipoDeInventario, costoCentavos, residuoCentavos = 0 }) => {
      const tipo = tipoDe(tipoDeInventario, evento);
      return [
        porFacturar(datos.proveedorId, costoCentavos),
        cargo({ ...costoDeVentas(tipo, { debe: 0 }) }, residuoCentavos),
        inventario(tipo, { haber: costoCentavos + residuoCentavos }),
      ];
    });
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe(`Devolución de mercadería sin factura ${datos.numero}`),
      origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
      lineas: lineas.filter(({ debe, haber }) => debe || haber),
    });
  }
}

/** Llegó la factura: lo recibido sale de «por facturar» contra el puente que ella cargó. */
class ReglaDeEntradaFacturada extends ReglaDeLoPorFacturar<DatosDeEntradaFacturada> {
  readonly nombres = ['inventarios.entrada_facturada'] as const;

  protected planearDatos(datos: DatosDeEntradaFacturada): PlanDeHecho {
    const recibido = sumar(datos.renglones, (r) => r.costoRecibidoCentavos);
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe('Factura de mercadería ya recibida'),
      origen: { modulo: ORIGENES_DE_INVENTARIOS.ligas, documentoId: datos.documentoId },
      lineas: [porFacturar(datos.proveedorId, recibido), cargo({ rol: 'puente_compras_de_inventario' }, -recibido)],
    });
  }
}

/** La cancelación de lo que una liga o una baja había asentado. */
function cancelando(modulo: string, datos: { documentoId: string; fecha: string }, motivo: string): PlanDeHecho {
  return {
    tipo: 'cancelacion',
    cancelacion: {
      fechaDelHecho: datos.fecha,
      origen: { modulo, documentoId: datos.documentoId },
      cancelacion: { forma: 'cancelar', sinVeto: true },
      motivo,
    },
  };
}

class ReglaDeEntradaDesligada extends ReglaDeLoPorFacturar<DatosDeEntradaFacturada> {
  readonly nombres = ['inventarios.entrada_desligada'] as const;

  protected planearDatos(datos: DatosDeEntradaFacturada): PlanDeHecho {
    return cancelando(ORIGENES_DE_INVENTARIOS.ligas, datos, 'Se desligó la factura de la mercadería recibida.');
  }
}

/**
 * La deuda que nunca se facturará. La bonificación baja el costo (en bodega y en lo ya salido) y su partida queda en la
 * rebaja, para que anularla la deshaga; el regalo y la deuda perdonada son otros ingresos.
 */
class ReglaDeBajaPorFacturar extends ReglaDeLoPorFacturar<DatosDeBajaPorFacturar> {
  readonly nombres = ['inventarios.baja_por_facturar'] as const;

  protected planearDatos(
    datos: DatosDeBajaPorFacturar,
    { evento, contexto }: { evento: EventoParaRegla; contexto: Contexto },
  ): PlanDeHecho {
    const debe = porFacturar(datos.proveedorId, datos.montoCentavos);
    const glosa = glosaDe('Baja de mercadería que no se facturará');
    const { ajuste } = datos;
    if (!ajuste) {
      const origen = { modulo: ORIGENES_DE_INVENTARIOS.bajas, documentoId: datos.documentoId };
      const lineas = [debe, cargo({ rol: 'otros_ingresos' }, -datos.montoCentavos)];
      return planDePartida({ fechaDelHecho: datos.fecha, glosa, origen, lineas });
    }
    const destinos = { evento, ajuste: ajuste.ajusteDeLoSalido ?? contexto.ajusteDeLoSalido };
    const rebaja = partesDe(ajuste).flatMap((parte) =>
      lineasDelInventario(parte, { ...destinos, documentoId: ajuste.documentoId }),
    );
    const partida = {
      fechaDelHecho: datos.fecha,
      glosa,
      origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: ajuste.documentoId },
      lineas: [debe, ...rebaja].filter((linea) => linea.debe || linea.haber),
    };
    const importes = { inventario: -datos.enBodegaCentavos, salidas: [], sinSalida: -datos.yaSalidoCentavos };
    return planDeCambioDeCosto([partida], { obrasEnUso: ajuste.obrasEnUso ?? [], fecha: datos.fecha, importes });
  }
}

/** La de una bonificación ya la quita la anulación de su rebaja. */
class ReglaDeBajaDeshecha extends ReglaDeLoPorFacturar<DatosDeBajaPorFacturar> {
  readonly nombres = ['inventarios.baja_por_facturar_deshecha'] as const;

  protected planearDatos(datos: DatosDeBajaPorFacturar): PlanDeHecho {
    if (datos.claseDeBaja === 'bonificacion') return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return cancelando(ORIGENES_DE_INVENTARIOS.bajas, datos, 'Se deshizo la baja de la mercadería sin factura.');
  }
}

export const reglasDeLoPorFacturar = (): ReglaDeHecho[] => [
  new ReglaDeEntradaPorFacturar(),
  new ReglaDeDevolucionPorFacturar(),
  new ReglaDeEntradaFacturada(),
  new ReglaDeEntradaDesligada(),
  new ReglaDeBajaPorFacturar(),
  new ReglaDeBajaDeshecha(),
];
