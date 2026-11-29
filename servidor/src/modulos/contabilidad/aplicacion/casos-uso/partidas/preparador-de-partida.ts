import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DatosDePartida, ContextoDePartida } from '../../../dominio/reglas-de-partida.js';
import { PartidaInvalida } from '../../../dominio/errores-de-partida.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import { lineasDeDatos, type LineaDePartida } from '../../../dominio/linea-de-partida.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import { revisarLineasEscritas } from '../../../dominio/reglas-de-lineas.js';
import type { PermisosDePartida, SolicitudDePartida, SolicitudDeLinea } from '../../dto/partida.dto.js';
import type { AuxiliaresDeLineas } from '../../puertos/puertos-de-partidas.js';
import type { DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Los datos de la partida ya revisados contra las cuentas y los auxiliares, con el contexto de las reglas. */
export interface PartidaPreparada {
  datos: DatosDePartida;
  contexto: ContextoDePartida;
}

const aLineaEscrita = (linea: SolicitudDeLinea) => ({
  ...linea,
  debe: aCentavos(linea.debe),
  haber: aCentavos(linea.haber),
});

function idsDeAuxiliares(lineas: readonly LineaDePartida[]): AuxiliaresDeLineas {
  const unicos = (ids: (string | null)[]) => [...new Set(ids.filter((id): id is string => id !== null))];
  return {
    terceros: unicos(lineas.map(({ terceroId }) => terceroId)),
    localidades: unicos(lineas.map(({ localidadId }) => localidadId)),
    departamentos: unicos(lineas.map(({ departamentoId }) => departamentoId)),
  };
}

/**
 * Lo que comparten escribir y cambiar un borrador: leer el inicio y la fecha de hoy, numerar las líneas, revisarlas
 * contra las cuentas (detalle, activas, auxiliares, control) y contra los terceros, localidades y departamentos que
 * nombran, y dejar el período del mes abierto y bloqueado.
 */
export class PreparadorDePartida {
  constructor(private readonly dependencias: DependenciasDePartidas) {}

  /** @throws ContabilidadSinIniciar, PartidaInvalida, LineaSinAuxiliar, CuentaDeControlSinPermiso y errores de cuenta. */
  async preparar(
    operador: Operador,
    solicitud: SolicitudDePartida,
    permisos: PermisosDePartida,
  ): Promise<PartidaPreparada> {
    const { inicios, reloj } = this.dependencias;
    const inicio = await inicios.obtener('compartido');
    if (!inicio) throw new ContabilidadSinIniciar();
    const lineas = lineasDeDatos(solicitud.lineas.map(aLineaEscrita));
    const esConciliatoria = await this.revisarLineas(lineas, permisos);
    return {
      contexto: { hoy: await reloj.hoy(operador), inicio: inicio.fecha },
      datos: {
        tipo: solicitud.tipo,
        fecha: solicitud.fecha,
        periodo13: solicitud.periodo13 ?? false,
        glosa: solicitud.glosa,
        referenciaDeRespaldo: solicitud.referenciaDeRespaldo ?? null,
        lineas,
        esConciliatoria,
      },
    };
  }

  /** El período de la fecha, creado si falta, bloqueado y abierto. @throws PeriodoContableCerrado, PeriodoDefinitivo */
  async exigirPeriodoAbierto(fecha: string, periodo13: boolean): Promise<void> {
    const periodo = await this.dependencias.periodos.bloquearParaEscribir(periodoDeFecha(fecha, periodo13));
    periodo.exigirAbierto();
  }

  private async revisarLineas(lineas: LineaDePartida[], permisos: PermisosDePartida): Promise<boolean> {
    const { cuentas } = this.dependencias;
    const encontradas = await cuentas.buscarVarias([...new Set(lineas.map(({ cuentaId }) => cuentaId))]);
    await this.exigirAuxiliaresExistentes(lineas);
    return revisarLineasEscritas(lineas, new Map(encontradas.map((cuenta) => [cuenta.id.valor, cuenta])), permisos);
  }

  private async exigirAuxiliaresExistentes(lineas: LineaDePartida[]): Promise<void> {
    const pedidos = idsDeAuxiliares(lineas);
    const existentes = await this.dependencias.auxiliares.existentes(pedidos);
    for (const clave of ['terceros', 'localidades', 'departamentos'] as const) {
      const faltante = pedidos[clave].find((id) => !existentes[clave].includes(id));
      if (faltante) throw new PartidaInvalida(`Alguno de los datos auxiliares (${clave}) de las líneas no existe.`);
    }
  }
}
