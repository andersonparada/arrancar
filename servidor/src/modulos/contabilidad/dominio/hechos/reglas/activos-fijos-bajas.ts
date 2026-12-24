import '../../../../core/contratos/activos-fijos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';

export const RECURSO_DE_BAJAS_DE_ACTIVOS = 'activos-fijos.bajas';

interface CifrasDeLaBaja {
  claseId: string;
  costoCentavos: number;
  depreciacionAcumuladaContableCentavos: number;
  valorEnLibrosCentavos: number;
}

/**
 * Sale el activo con su depreciación acumulada: el costo al Haber, la acumulada al Debe y la diferencia es el valor en
 * libros. La acumulada puede ser negativa unos días (el exceso de una nota cuenta la cuota del mes aún sin asentar,
 * CT-ORI-e): entonces va al Haber por su valor absoluto.
 */
function lineasDeLaSalida(datos: CifrasDeLaBaja): LineaPlanificada[] {
  const acumulada = datos.depreciacionAcumuladaContableCentavos;
  const lineas: LineaPlanificada[] = [
    { rol: 'activo_fijo', llave: datos.claseId, debe: 0, haber: datos.costoCentavos },
  ];
  if (acumulada !== 0) {
    const [debe, haber] = acumulada > 0 ? [acumulada, 0] : [0, -acumulada];
    lineas.push({ rol: 'depreciacion_acumulada', llave: datos.claseId, debe, haber });
  }
  return lineas;
}

/**
 * Dar de baja un activo (destrucción, robo, donación…): sale su costo y su depreciación acumulada, y lo que le quedaba en
 * libros es una pérdida. Un bien de control o de terceros no tiene costo en libros: no lleva partida.
 */
export class ReglaDeActivoDadoDeBaja implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.activo_dado_de_baja'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.activo_dado_de_baja']>(evento);
    if (datos.costoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const lineas = lineasDeLaSalida(datos);
    if (datos.valorEnLibrosCentavos > 0)
      lineas.push({ rol: 'perdida_en_baja_de_activos', debe: datos.valorEnLibrosCentavos, haber: 0 });
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Baja de un activo fijo (${nombreEnGlosa(datos.causa)})`),
        origen: { modulo: RECURSO_DE_BAJAS_DE_ACTIVOS, documentoId: datos.bajaId },
        lineas,
      },
    };
  }
}

type DatosDeLaVenta = EventosDominio['activos-fijos.activo_vendido'];

/** Lo por cobrar y el IVA, la salida del activo y el resultado de la venta (precio menos valor en libros) con su signo. */
function lineasDeLaVenta(datos: DatosDeLaVenta): LineaPlanificada[] {
  const resultado = datos.precioCentavos - datos.valorEnLibrosCentavos;
  return [
    { rol: 'cuentas_por_cobrar_otras', debe: datos.precioCentavos + datos.ivaCentavos, haber: 0 },
    { rol: 'iva_debito_fiscal', debe: 0, haber: datos.ivaCentavos },
    ...lineasDeLaSalida(datos),
    { rol: 'resultado_en_venta_de_activos', debe: Math.max(-resultado, 0), haber: Math.max(resultado, 0) },
  ];
}

/**
 * Vender un activo: lo vendido queda por cobrar (el cobro lo registra Bancos como depósito «Venta de activo»), el IVA es
 * débito fiscal y el resultado (precio menos valor en libros) va, con su signo, a `resultado_en_venta_de_activos`. Un bien de
 * control sin costo en libros lleva todo el precio al resultado.
 */
export class ReglaDeActivoVendido implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.activo_vendido'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<DatosDeLaVenta>(evento);
    const lineas = lineasDeLaVenta(datos);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(
          `Venta de un activo fijo (factura ${datos.serieFel ? `${datos.serieFel}-` : ''}${datos.numeroFel})`,
        ),
        origen: { modulo: RECURSO_DE_BAJAS_DE_ACTIVOS, documentoId: datos.bajaId },
        lineas,
      },
    };
  }
}

/** Anular una baja o venta: se deshace su partida (se cancela y, si el mes cerró, se reversa). */
export class ReglaDeBajaAnulada implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.baja_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.baja_anulada']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_BAJAS_DE_ACTIVOS, documentoId: datos.bajaId },
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: 'Baja o venta de un activo fijo anulada',
      },
    };
  }
}
