import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { MARCAS_DE_LINEA } from '../haber-del-origen.js';
import type { AvisoDelHecho, EventoParaRegla, PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { ORIGENES_DE_INVENTARIOS, ReglaDeInventarios } from './inventarios-comunes.js';
import { cuentaDelFaltante } from './inventarios-destinos.js';

type Datos = EventosDominio['inventarios.soporte_de_faltante_completado' | 'inventarios.soporte_de_faltante_retirado'];

/**
 * El faltante cambia entre las cuentas de los que tienen soporte y los que no. Si era de un ejercicio anterior su gasto
 * ya cerró: no hay partida y el contador decide si rectifica (B-P4).
 */
abstract class ReglaDeSoporte extends ReglaDeInventarios<Datos> {
  protected override readonly version = 1;
  protected abstract readonly glosa: string;
  protected abstract readonly aviso: AvisoDelHecho;
  /** Si el monto pasa a la cuenta con soporte (o a la de sin soporte). */
  protected abstract readonly aConSoporte: boolean;
  /** De dónde sale el monto que cambia de cuenta. */
  protected abstract readonly contrapartida: Pick<PartidaPlanificada, 'haberDelOrigen' | 'soloSiCambiaDeCuenta'>;

  protected planearDatos(datos: Datos, _hecho: { evento: EventoParaRegla }): PlanDeHecho {
    const { fecha, fechaDelFaltante, costoCentavos } = datos;
    if (fechaDelFaltante.slice(0, 4) < fecha.slice(0, 4)) {
      return { tipo: 'sin_partida', fechaDelHecho: fecha, aviso: this.aviso };
    }
    const sufijo = datos.ajusteDeCorreccionId ? ', al anular una corrección' : '';
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fecha,
        glosa: glosaDe(`${this.glosa}${sufijo}`),
        origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
        accesoria: true,
        soloConPartidaVigente: true,
        ...this.contrapartida,
        lineas: [
          { ...cuentaDelFaltante(this.aConSoporte), debe: costoCentavos, haber: 0 },
          { ...cuentaDelFaltante(!this.aConSoporte), debe: 0, haber: costoCentavos },
        ],
      },
    };
  }
}

export class ReglaDeSoporteCompletado extends ReglaDeSoporte {
  readonly nombres = ['inventarios.soporte_de_faltante_completado'] as const;
  protected override readonly glosa = 'Soporte de un faltante de inventario';
  protected override readonly aviso = 'soporte_de_ejercicio_anterior';
  protected override readonly aConSoporte = true;
  /** Desde la cuenta que de verdad cargó el faltante, aunque el enlace haya cambiado después. */
  protected override readonly contrapartida = { haberDelOrigen: { marca: MARCAS_DE_LINEA.faltanteSinSoporte } };
}

export class ReglaDeSoporteRetirado extends ReglaDeSoporte {
  readonly nombres = ['inventarios.soporte_de_faltante_retirado'] as const;
  protected override readonly glosa = 'Faltante de inventario que quedó sin soporte';
  protected override readonly aviso = 'soporte_retirado_de_ejercicio_anterior';
  protected override readonly aConSoporte = false;
  /** Vuelve desde la cuenta con soporte, que no lleva marca. */
  protected override readonly contrapartida = { soloSiCambiaDeCuenta: true };
}
