import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { MARCAS_DE_LINEA } from '../haber-del-origen.js';
import type { EventoParaRegla, PlanDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { ORIGENES_DE_INVENTARIOS, ReglaDeInventarios } from './inventarios-comunes.js';
import { cuentaDelFaltante } from './inventarios-destinos.js';

type Datos = EventosDominio['inventarios.soporte_de_faltante_completado'];

/**
 * El faltante pasa a la cuenta de los que tienen soporte, desde la cuenta que lo cargó. Si era de un ejercicio anterior su gasto ya cerró: no hay
 * partida y el contador decide si rectifica (B-P4).
 */
export class ReglaDeSoporteCompletado extends ReglaDeInventarios<Datos> {
  readonly nombres = ['inventarios.soporte_de_faltante_completado'] as const;
  protected override readonly version = 1;

  protected planearDatos(datos: Datos, _hecho: { evento: EventoParaRegla }): PlanDeHecho {
    const { fecha, fechaDelFaltante, costoCentavos } = datos;
    if (fechaDelFaltante.slice(0, 4) < fecha.slice(0, 4)) {
      return { tipo: 'sin_partida', fechaDelHecho: fecha, aviso: 'soporte_de_ejercicio_anterior' };
    }
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fecha,
        glosa: glosaDe('Soporte de un faltante de inventario'),
        origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
        accesoria: true,
        soloConPartidaVigente: true,
        haberDelOrigen: { marca: MARCAS_DE_LINEA.faltanteSinSoporte },
        lineas: [
          { ...cuentaDelFaltante(true), debe: costoCentavos, haber: 0 },
          { ...cuentaDelFaltante(false), debe: 0, haber: costoCentavos },
        ],
      },
    };
  }
}
