import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { MARCAS_DE_LINEA } from '../haber-del-origen.js';
import type { AvisoDelHecho, EventoParaRegla, PlanDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { ORIGENES_DE_INVENTARIOS, ReglaDeInventarios } from './inventarios-comunes.js';
import { cuentaDelFaltante } from './inventarios-destinos.js';

type Datos = EventosDominio['inventarios.soporte_de_faltante_completado' | 'inventarios.soporte_de_faltante_retirado'];

/**
 * El faltante cambia entre las cuentas de los que tienen soporte y los que no, desde la cuenta que de verdad lo cargó.
 * Si su gasto quedó en la contabilidad de otro año no se mueve y queda el aviso (CT-ORI-m, H1): lo decide la partida,
 * no la fecha del faltante.
 */
abstract class ReglaDeSoporte extends ReglaDeInventarios<Datos> {
  protected override readonly version = 1;
  protected abstract readonly glosa: string;
  protected abstract readonly aviso: AvisoDelHecho;
  /** Si el monto pasa a la cuenta con soporte (o a la de sin soporte). */
  protected abstract readonly aConSoporte: boolean;
  /** La marca de las líneas de donde sale el monto: las del faltante propio de este documento. */
  protected abstract readonly marca: string;

  protected planearDatos(datos: Datos, _hecho: { evento: EventoParaRegla }): PlanDeHecho {
    const { fecha, fechaDelFaltante, costoCentavos } = datos;
    const sufijo = datos.ajusteDeCorreccionId ? ', al anular una corrección' : '';
    const haberDelOrigen = {
      marca: this.marca,
      avisoDeEjercicioAnterior: this.aviso,
      fechaDelOrigen: fechaDelFaltante,
    };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fecha,
        glosa: glosaDe(`${this.glosa}${sufijo}`),
        origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
        accesoria: true,
        soloConPartidaVigente: true,
        haberDelOrigen,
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
  protected override readonly marca = MARCAS_DE_LINEA.faltanteSinSoporte;
}

export class ReglaDeSoporteRetirado extends ReglaDeSoporte {
  readonly nombres = ['inventarios.soporte_de_faltante_retirado'] as const;
  protected override readonly glosa = 'Faltante de inventario que quedó sin soporte';
  protected override readonly aviso = 'soporte_retirado_de_ejercicio_anterior';
  protected override readonly aConSoporte = false;
  protected override readonly marca = MARCAS_DE_LINEA.faltanteConSoporte;
}
