import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import {
  SaldoInicialConCargaCerrada,
  SaldoInicialDelRubroRepetido,
  SaldoInicialSinFechaDeInicio,
} from '../../../dominio/errores-de-saldo-inicial.js';
import {
  exigirCorteAnteriorAlInicio,
  renglonesValidosDeSaldoInicial,
  type RenglonValidoDeSaldoInicial,
} from '../../../dominio/saldo-inicial-del-ciclo.js';
import type {
  SaldoInicialCargadoDto,
  SaldoInicialConAvisosDto,
  SolicitudDeSaldoInicial,
} from '../../dto/saldo-inicial.dto.js';
import type { CargaInicialDeLaEmpresa, ReferenciasDeSaldoInicial } from '../../puertos/carga-inicial.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { PermisosDelOperador } from '../../puertos/reapertura-de-activos-fijos.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';
import {
  exigirPermisosDeSaldoInicial,
  exigirRubrosActivos,
  FilasDelSaldoInicial,
  saldoCargado,
  type RenglonVigenteDeSaldoInicial,
} from './filas-del-saldo-inicial.js';
import { avisosDelSaldoCargado } from './avisos-del-saldo-cargado.js';
import { exigirCicloSinImpedimento } from './impedimento-del-saldo-inicial.js';

/** Lo que usan la carga, la corrección y la anulación del saldo inicial de un ciclo. */
export interface DependenciasDeSaldoInicial {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  ciclos: RepositorioCiclos;
  auxiliar: AuxiliarDeCostos;
  referencias: ReferenciasDeSaldoInicial;
  cargaInicial: CargaInicialDeLaEmpresa;
  permisos: PermisosDelOperador;
}

type Entrada = { cicloId: string; solicitud: SolicitudDeSaldoInicial };

/** Un rubro ya cargado (vigente) no se repite. */
function exigirRubrosSinRepetir(
  vigentes: readonly RenglonVigenteDeSaldoInicial[],
  nuevos: readonly RenglonValidoDeSaldoInicial[],
): void {
  const cargados = new Set(vigentes.map(({ rubroId }) => rubroId));
  if (nuevos.some(({ rubroId }) => cargados.has(rubroId))) throw new SaldoInicialDelRubroRepetido();
}

export class CargarSaldoInicialDelCiclo {
  private readonly filas: FilasDelSaldoInicial;

  constructor(private readonly dependencias: DependenciasDeSaldoInicial) {
    this.filas = new FilasDelSaldoInicial(dependencias.auxiliar);
  }

  /**
   * Carga el costo acumulado de un ciclo al corte, por rubro (carga inicial, `diseno-cultivos.md` §8): una fila
   * `saldo_inicial` del auxiliar por rubro, con la fecha de corte anotada en el ciclo, que pasa a «en curso». Crea costo
   * contable sin documento (S-3): exige `costos.ver` y `cargar-saldo-inicial`, la carga abierta y una fecha de corte
   * anterior a la fecha de inicio. Deja rastro en la auditoría.
   * @throws SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial si falta alguno de los dos permisos.
   * @throws SaldoInicialInvalido si la fecha, los rubros o los montos no sirven.
   * @throws SaldoInicialSinFechaDeInicio, SaldoInicialConCargaCerrada según la carga de la empresa.
   * @throws RecursoNoEncontrado si el ciclo o un rubro no existen (o están inactivos) o el operador no los ve.
   * @throws CicloNoAbierto, CicloInvalido, SaldoInicialConCostoSalido, SaldoInicialDelRubroRepetido.
   */
  async ejecutar(operador: Operador, entrada: Entrada): Promise<SaldoInicialConAvisosDto> {
    await exigirPermisosDeSaldoInicial(this.dependencias.permisos, operador);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.cargar(operador, entrada));
  }

  private async cargar(operador: Operador, entrada: Entrada): Promise<SaldoInicialConAvisosDto> {
    const { ciclos, referencias } = this.dependencias;
    const { fechaDeCorte } = entrada.solicitud;
    const renglones = renglonesValidosDeSaldoInicial(entrada.solicitud.renglones);
    const fechaDeInicio = await this.fechaDeInicio(operador);
    exigirCorteAnteriorAlInicio({ fechaDeCorte, fechaDeInicio });
    const ciclo = await cicloExistente(ciclos, entrada.cicloId);
    const { filas, vigentes } = await this.filas.delCiclo(entrada.cicloId);
    await exigirCicloSinImpedimento(referencias, { ciclo, filas });
    exigirRubrosSinRepetir(vigentes, renglones);
    await exigirRubrosActivos(referencias, renglones);
    ciclo.registrarSaldoInicial(fechaDeCorte);
    await ciclos.guardar(ciclo);
    await this.filas.agregar(ciclo, { fechaDeCorte, renglones });
    const cargado = await this.registrar(entrada.cicloId, { fechaDeCorte, renglones });
    return { ...cargado, ...(await avisosDelSaldoCargado(referencias, { ciclo, fechaDeCorte, fechaDeInicio })) };
  }

  private async fechaDeInicio(operador: Operador): Promise<string> {
    const { fechaDeInicio, cerrada } = await this.dependencias.cargaInicial.obtener(operador);
    if (fechaDeInicio === null) throw new SaldoInicialSinFechaDeInicio();
    if (cerrada) throw new SaldoInicialConCargaCerrada();
    return fechaDeInicio;
  }

  private async registrar(
    cicloId: string,
    entrada: { fechaDeCorte: string; renglones: readonly RenglonValidoDeSaldoInicial[] },
  ): Promise<SaldoInicialCargadoDto> {
    const cargado = saldoCargado({ cicloId, ...entrada });
    await this.dependencias.auditoria.registrar({
      recurso: 'cultivos.ciclos',
      registroId: cicloId,
      accion: 'crear',
      anterior: cargado,
      motivo: 'Carga inicial: costo acumulado al corte',
    });
    return cargado;
  }
}
