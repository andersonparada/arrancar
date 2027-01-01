import type { DatosDeSaldoInicialDeInventario } from '../../../../core/contratos/inventarios-contabilidad.contratos.js';
import type { CancelacionPlanificada, EventoParaRegla, PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import {
  inventario,
  ORIGENES_DE_INVENTARIOS,
  planDePartida,
  ReglaDeInventarios,
  tipoDe,
} from './inventarios-comunes.js';
import { entradaSinCompra } from './inventarios-entradas.js';

/** Los del saldo inicial de bodega: al armar la apertura se resuelven los anotados antes de haber contabilidad. */
export const EVENTOS_DE_SALDO_INICIAL_DE_BODEGA: readonly string[] = [
  'inventarios.saldo_inicial_registrado',
  'inventarios.saldo_inicial_corregido',
  'inventarios.saldo_inicial_eliminado',
];

type Datos = DatosDeSaldoInicialDeInventario;
type Hecho = { evento: EventoParaRegla };

function partidaDelSaldo(datos: Datos, evento: EventoParaRegla): PartidaPlanificada {
  const tipo = tipoDe(datos.tipoDeInventario, evento);
  return {
    fechaDelHecho: datos.fecha,
    glosa: glosaDe('Saldo inicial de inventario'),
    origen: { modulo: ORIGENES_DE_INVENTARIOS.saldosIniciales, documentoId: datos.movimientoId },
    lineas: [
      inventario(tipo, { debe: datos.costoCentavos }),
      entradaSinCompra('existencia_inicial', datos.costoCentavos),
    ],
  };
}

/** El renglón deja de valer: su partida «nunca existió». */
function cancelacionDelSaldo(datos: Datos, movimientoId: string, motivo: string): CancelacionPlanificada {
  return {
    fechaDelHecho: datos.fecha,
    origen: { modulo: ORIGENES_DE_INVENTARIOS.saldosIniciales, documentoId: movimientoId },
    cancelacion: { forma: 'cancelar', sinVeto: true },
    motivo,
  };
}

export class ReglaDeSaldoInicialRegistrado extends ReglaDeInventarios<Datos> {
  readonly nombres = ['inventarios.saldo_inicial_registrado'] as const;
  protected override readonly version = 1;

  protected planearDatos(datos: Datos, { evento }: Hecho): PlanDeHecho {
    return planDePartida(partidaDelSaldo(datos, evento));
  }
}

export class ReglaDeSaldoInicialCorregido extends ReglaDeInventarios<Datos> {
  readonly nombres = ['inventarios.saldo_inicial_corregido'] as const;
  protected override readonly version = 1;

  protected planearDatos(datos: Datos, { evento }: Hecho): PlanDeHecho {
    const anterior = datos.movimientoAnteriorId ?? datos.movimientoId;
    return {
      tipo: 'correccion',
      cancelacion: cancelacionDelSaldo(datos, anterior, 'Se corrigió el saldo inicial.'),
      partida: partidaDelSaldo(datos, evento),
    };
  }
}

export class ReglaDeSaldoInicialEliminado extends ReglaDeInventarios<Datos> {
  readonly nombres = ['inventarios.saldo_inicial_eliminado'] as const;
  protected override readonly version = 1;

  protected planearDatos(datos: Datos): PlanDeHecho {
    const cancelacion = cancelacionDelSaldo(datos, datos.movimientoId, 'Se quitó el saldo inicial.');
    return { tipo: 'cancelacion', cancelacion };
  }
}
