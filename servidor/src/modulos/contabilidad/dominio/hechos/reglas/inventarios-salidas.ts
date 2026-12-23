import type { DatosComunes, RenglonDeEvento } from '../../../../core/contratos/inventarios.contratos.js';
import type { EventoParaRegla, LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import {
  inventario,
  ORIGENES_DE_INVENTARIOS,
  planDePartida,
  ReglaDeInventarios,
  tipoDe,
} from './inventarios-comunes.js';
import {
  cuentaDelConsumo,
  cuentaDeLaSalidaEspecial,
  MODULOS_QUE_ASIENTAN_SU_SALIDA,
  type DestinoDeLaSalida,
} from './inventarios-destinos.js';

type Hecho = { evento: EventoParaRegla };
type Cuenta = Omit<LineaPlanificada, 'debe' | 'haber'>;

/** Cada renglón: el costo a su cuenta contra el inventario de su tipo. */
function lineasDeLaSalida(
  renglones: readonly RenglonDeEvento[],
  cuenta: Cuenta,
  evento: EventoParaRegla,
): LineaPlanificada[] {
  return renglones.flatMap((renglon) => [
    { ...cuenta, debe: renglon.costoCentavos, haber: 0 },
    inventario(tipoDe(renglon.tipoDeInventario, evento), { haber: renglon.costoCentavos }),
  ]);
}

function partidaDeDocumento(datos: DatosComunes, glosa: string, lineas: LineaPlanificada[]) {
  return {
    fechaDelHecho: datos.fecha,
    glosa: glosaDe(`${glosa} ${datos.numero}`),
    origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
    lineas,
  };
}

export class ReglaDeSalidaPorConsumo extends ReglaDeInventarios<DatosComunes & DestinoDeLaSalida> {
  readonly nombres = ['inventarios.salida_registrada'] as const;

  protected planearDatos(datos: DatosComunes & DestinoDeLaSalida, { evento }: Hecho): PlanDeHecho {
    if (MODULOS_QUE_ASIENTAN_SU_SALIDA.includes(datos.moduloDeDestino ?? '')) {
      return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    }
    const lineas = lineasDeLaSalida(datos.renglones, cuentaDelConsumo(datos, evento), evento);
    return planDePartida(partidaDeDocumento(datos, 'Salida de inventario', lineas));
  }
}

export class ReglaDeSalidaEspecial extends ReglaDeInventarios<DatosComunes & { causa: string }> {
  readonly nombres = ['inventarios.salida_especial'] as const;

  protected planearDatos(datos: DatosComunes & { causa: string }, { evento }: Hecho): PlanDeHecho {
    const lineas = lineasDeLaSalida(datos.renglones, cuentaDeLaSalidaEspecial(datos.causa), evento);
    return planDePartida(partidaDeDocumento(datos, 'Salida especial de inventario', lineas));
  }
}

/** La mercadería vuelve de una obra: el inventario contra las construcciones en curso. */
export class ReglaDeDevolucionDeObra extends ReglaDeInventarios<DatosComunes> {
  readonly nombres = ['inventarios.devolucion_de_obra'] as const;
  protected override readonly version = 1;

  protected planearDatos(datos: DatosComunes, { evento }: Hecho): PlanDeHecho {
    const lineas = datos.renglones.flatMap((renglon): LineaPlanificada[] => [
      inventario(tipoDe(renglon.tipoDeInventario, evento), { debe: renglon.costoCentavos }),
      { rol: 'construcciones_en_curso', debe: 0, haber: renglon.costoCentavos },
    ]);
    return planDePartida(partidaDeDocumento(datos, 'Devolución de obra', lineas));
  }
}
