import type { LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { ORIGENES_DE_INVENTARIOS, planDePartida, ReglaDeInventarios } from './inventarios-comunes.js';

interface DatosDeDeterioro {
  deterioroId: string;
  numero: number;
  fecha: string;
  montoCentavos: number;
}

const origenDe = (documentoId: string) => ({ modulo: ORIGENES_DE_INVENTARIOS.deterioros, documentoId });

/** El gasto contra su estimación; la reversión, al revés. No mueve el inventario ni el costo fiscal. */
function lineasDelDeterioro(monto: number, esReversion: boolean): LineaPlanificada[] {
  const lado = (alDebe: boolean) => (alDebe ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });
  return [
    { rol: 'deterioro_de_inventarios', ...lado(!esReversion) },
    { rol: 'estimacion_de_deterioro_de_inventarios', ...lado(esReversion) },
  ];
}

abstract class ReglaDeEstimacion extends ReglaDeInventarios<DatosDeDeterioro> {
  protected abstract readonly esReversion: boolean;
  protected abstract readonly glosa: string;

  protected planearDatos(datos: DatosDeDeterioro): PlanDeHecho {
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe(`${this.glosa} ${datos.numero}`),
      origen: origenDe(datos.deterioroId),
      lineas: lineasDelDeterioro(datos.montoCentavos, this.esReversion),
    });
  }
}

export class ReglaDeDeterioroRegistrado extends ReglaDeEstimacion {
  readonly nombres = ['inventarios.deterioro_registrado'] as const;
  protected readonly esReversion = false;
  protected readonly glosa = 'Deterioro de inventario';
}

export class ReglaDeDeterioroRevertido extends ReglaDeEstimacion {
  readonly nombres = ['inventarios.deterioro_revertido'] as const;
  protected readonly esReversion = true;
  protected readonly glosa = 'Reversión de deterioro de inventario';
}

export class ReglaDeDeterioroAnulado extends ReglaDeInventarios<DatosDeDeterioro> {
  readonly nombres = ['inventarios.deterioro_anulado'] as const;

  protected planearDatos(datos: DatosDeDeterioro): PlanDeHecho {
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: origenDe(datos.deterioroId),
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: 'Se anuló el deterioro.',
      },
    };
  }
}
