import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CicloSinSaldoInicial } from '../../../dominio/errores-de-saldo-inicial.js';
import {
  exigirCorteAnteriorAlInicio,
  motivoDeCorreccion,
  renglonesValidosDeSaldoInicial,
  type RenglonValidoDeSaldoInicial,
} from '../../../dominio/saldo-inicial-del-ciclo.js';
import type { SaldoInicialCorregidoDto, SolicitudDeCorreccionDeSaldoInicial } from '../../dto/saldo-inicial.dto.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';
import type { DependenciasDeSaldoInicial } from './cargar-saldo-inicial-del-ciclo.js';
import {
  exigirQuienCargaSaldoInicial,
  exigirRubrosActivos,
  fechaDeInicioParaCorregir,
  FilasDelSaldoInicial,
  saldoCargado,
  saldoVigenteDe,
  type RenglonVigenteDeSaldoInicial,
} from './filas-del-saldo-inicial.js';
import { avisosDelSaldoCargado } from './avisos-del-saldo-cargado.js';
import { exigirCicloSinImpedimento, exigirSaldoQueCubraLasMarcas } from './impedimento-del-saldo-inicial.js';

type Entrada = { cicloId: string; solicitud: SolicitudDeCorreccionDeSaldoInicial };

const totalDe = (renglones: ReadonlyArray<{ montoCentavos: number }>): number =>
  renglones.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);

export class CorregirSaldoInicialDelCiclo {
  private readonly filas: FilasDelSaldoInicial;

  constructor(private readonly dependencias: DependenciasDeSaldoInicial) {
    this.filas = new FilasDelSaldoInicial(dependencias.auxiliar);
  }

  /**
   * Corrige el saldo inicial de un ciclo con la carga abierta (respuesta del representante del 2026-12-21): pone una fila
   * contraria por cada renglón vigente y agrega los renglones nuevos, con sus rubros, montos y fecha de corte, todo en la
   * misma transacción. Nada se borra. Deja `corregir` en la auditoría con lo anterior y lo nuevo, y exige motivo. Con la
   * carga cerrada se rechaza: el ajuste se hace en Contabilidad. Pide los mismos permisos que cargar.
   * @throws SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial si falta alguno de los dos permisos.
   * @throws SaldoInicialInvalido si el motivo, la fecha, los rubros o los montos no sirven.
   * @throws SaldoInicialSinFechaDeInicio, CorreccionConCargaCerrada según la carga de la empresa.
   * @throws RecursoNoEncontrado si el ciclo o un rubro no existen (o están inactivos) o el operador no los ve.
   * @throws CicloNoAbierto, CicloSinSaldoInicial, SaldoInicialConCostoSalido.
   */
  async ejecutar(operador: Operador, entrada: Entrada): Promise<SaldoInicialCorregidoDto> {
    await exigirQuienCargaSaldoInicial(this.dependencias.permisos, operador);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.corregir(operador, entrada));
  }

  private async corregir(operador: Operador, entrada: Entrada): Promise<SaldoInicialCorregidoDto> {
    const { ciclos, referencias, auditoria } = this.dependencias;
    const { cicloId, solicitud } = entrada;
    const motivo = motivoDeCorreccion(solicitud.motivo);
    const renglones = renglonesValidosDeSaldoInicial(solicitud.renglones);
    const { fechaDeCorte } = solicitud;
    const fechaDeInicio = await this.inicioParaElCorte(operador, fechaDeCorte);
    const ciclo = await cicloExistente(ciclos, cicloId);
    const { filas, vigentes } = await this.filas.delCiclo(cicloId);
    await exigirCicloSinImpedimento(referencias, { ciclo, filas });
    if (vigentes.length === 0) throw new CicloSinSaldoInicial();
    await exigirRubrosActivos(referencias, renglones);
    const totales = { anteriorCentavos: totalDe(vigentes), nuevoCentavos: totalDe(renglones) };
    await exigirSaldoQueCubraLasMarcas(referencias, { cicloId, ...totales });
    ciclo.corregirSaldoInicial(fechaDeCorte);
    await ciclos.guardar(ciclo);
    await this.reponer(ciclo, { vigentes, fechaDeCorte, renglones });
    const resultado = this.resultado({ cicloId, vigentes, fechaDeCorte, renglones });
    const registro = { recurso: 'cultivos.ciclos', registroId: cicloId, accion: 'corregir' } as const;
    await auditoria.registrar({ ...registro, anterior: resultado, motivo });
    return { ...resultado, ...(await avisosDelSaldoCargado(referencias, { ciclo, fechaDeCorte, fechaDeInicio })) };
  }

  private async inicioParaElCorte(operador: Operador, fechaDeCorte: string): Promise<string> {
    const fechaDeInicio = await fechaDeInicioParaCorregir(this.dependencias.cargaInicial, operador);
    exigirCorteAnteriorAlInicio({ fechaDeCorte, fechaDeInicio });
    return fechaDeInicio;
  }

  /** La fila contraria de cada renglón vigente y los renglones nuevos. */
  private async reponer(
    ciclo: Ciclo,
    entrada: {
      vigentes: readonly RenglonVigenteDeSaldoInicial[];
      fechaDeCorte: string;
      renglones: readonly RenglonValidoDeSaldoInicial[];
    },
  ): Promise<void> {
    await this.filas.contrariar(ciclo, entrada.vigentes);
    await this.filas.agregar(ciclo, { fechaDeCorte: entrada.fechaDeCorte, renglones: entrada.renglones });
  }

  private resultado(entrada: {
    cicloId: string;
    vigentes: readonly RenglonVigenteDeSaldoInicial[];
    fechaDeCorte: string;
    renglones: readonly RenglonValidoDeSaldoInicial[];
  }): Pick<SaldoInicialCorregidoDto, 'anterior' | 'nuevo'> {
    const { cicloId, vigentes, fechaDeCorte, renglones } = entrada;
    return { anterior: saldoVigenteDe(cicloId, vigentes), nuevo: saldoCargado({ cicloId, fechaDeCorte, renglones }) };
  }
}
