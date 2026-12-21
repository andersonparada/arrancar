import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  SaldoInicialConCargaCerrada,
  SaldoInicialConMovimientos,
  SaldoInicialDelRubroRepetido,
  SaldoInicialSinFechaDeInicio,
} from '../../../dominio/errores-de-saldo-inicial.js';
import {
  exigirCorteAnteriorAlInicio,
  renglonesValidosDeSaldoInicial,
  type RenglonValidoDeSaldoInicial,
} from '../../../dominio/saldo-inicial-del-ciclo.js';
import { SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial } from '../../errores-de-costos.js';
import type { SaldoInicialCargadoDto, SolicitudDeSaldoInicial } from '../../dto/saldo-inicial.dto.js';
import type { CargaInicialDeLaEmpresa, ReferenciasDeSaldoInicial } from '../../puertos/carga-inicial.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { PermisosDelOperador } from '../../puertos/reapertura-de-activos-fijos.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';

const PERMISO_DE_COSTOS = 'cultivos.costos.ver';
const PERMISO_DE_CARGA = 'cultivos.ciclos.cargar-saldo-inicial';

/** Lo que usa la carga del saldo inicial de un ciclo. */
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

/** Lo que el ciclo debe cumplir para recibir saldo inicial: sin otros movimientos ni rubros repetidos. */
function exigirCicloSinMovimientosAjenos(
  filas: ReadonlyArray<{ origen: string; rubroId: string | null }>,
  nuevos: readonly RenglonValidoDeSaldoInicial[],
): void {
  if (filas.some((fila) => fila.origen !== 'saldo_inicial')) throw new SaldoInicialConMovimientos();
  const cargados = new Set(filas.map((fila) => fila.rubroId));
  if (nuevos.some(({ rubroId }) => cargados.has(rubroId))) throw new SaldoInicialDelRubroRepetido();
}

export class CargarSaldoInicialDelCiclo {
  constructor(private readonly dependencias: DependenciasDeSaldoInicial) {}

  /**
   * Carga el costo acumulado de un ciclo al corte, por rubro (carga inicial, `diseno-cultivos.md` §8): una fila
   * `saldo_inicial` del auxiliar por rubro, con la fecha de corte anotada en el ciclo, que pasa a «en curso». Crea costo
   * contable sin documento (S-3): exige `costos.ver` y `cargar-saldo-inicial`, la carga abierta y una fecha de corte
   * anterior a la fecha de inicio. Deja rastro en la auditoría.
   * @throws SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial si falta alguno de los dos permisos.
   * @throws SaldoInicialInvalido si la fecha, los rubros o los montos no sirven.
   * @throws SaldoInicialSinFechaDeInicio, SaldoInicialConCargaCerrada según la carga de la empresa.
   * @throws RecursoNoEncontrado si el ciclo o un rubro no existen (o están inactivos) o el operador no los ve.
   * @throws CicloNoAbierto, CicloInvalido, SaldoInicialConMovimientos, SaldoInicialDelRubroRepetido.
   */
  async ejecutar(operador: Operador, entrada: Entrada): Promise<SaldoInicialCargadoDto> {
    await this.exigirPermisos(operador);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.cargar(operador, entrada));
  }

  private async exigirPermisos(operador: Operador): Promise<void> {
    const { permisos } = this.dependencias;
    if (!(await permisos.tiene(operador, PERMISO_DE_COSTOS))) throw new SinPermisoDeCostos();
    if (!(await permisos.tiene(operador, PERMISO_DE_CARGA))) throw new SinPermisoParaCargarSaldoInicial();
  }

  private async cargar(operador: Operador, entrada: Entrada): Promise<SaldoInicialCargadoDto> {
    const { ciclos, auxiliar } = this.dependencias;
    const { fechaDeCorte } = entrada.solicitud;
    const renglones = renglonesValidosDeSaldoInicial(entrada.solicitud.renglones);
    exigirCorteAnteriorAlInicio({ fechaDeCorte, fechaDeInicio: await this.fechaDeInicio(operador) });
    const ciclo = await cicloExistente(ciclos, entrada.cicloId);
    exigirCicloSinMovimientosAjenos((await auxiliar.deCiclo(entrada.cicloId)).filas, renglones);
    await this.exigirRubros(renglones);
    ciclo.registrarSaldoInicial(fechaDeCorte);
    await ciclos.guardar(ciclo);
    await this.agregarFilas(ciclo, { fechaDeCorte, renglones });
    return this.registrar(entrada.cicloId, { fechaDeCorte, renglones });
  }

  private async fechaDeInicio(operador: Operador): Promise<string> {
    const { fechaDeInicio, cerrada } = await this.dependencias.cargaInicial.obtener(operador);
    if (fechaDeInicio === null) throw new SaldoInicialSinFechaDeInicio();
    if (cerrada) throw new SaldoInicialConCargaCerrada();
    return fechaDeInicio;
  }

  private async exigirRubros(renglones: readonly RenglonValidoDeSaldoInicial[]): Promise<void> {
    for (const { rubroId } of renglones)
      if (!(await this.dependencias.referencias.rubroActivo(rubroId))) throw new RecursoNoEncontrado('El rubro');
  }

  private async agregarFilas(
    ciclo: Ciclo,
    entrada: { fechaDeCorte: string; renglones: readonly RenglonValidoDeSaldoInicial[] },
  ): Promise<void> {
    const { id, empresaId, localidadId } = ciclo.instantanea();
    for (const { rubroId, montoCentavos } of entrada.renglones)
      await this.dependencias.auxiliar.agregar({
        ...{ empresaId: empresaId.valor, cicloId: id.valor, localidadId, parcelaId: null },
        ...{ fecha: entrada.fechaDeCorte, rubroId, montoCentavos, esReversa: false },
        origen: 'saldo_inicial',
        origenId: Identificador.nuevo().valor,
      });
  }

  private async registrar(
    cicloId: string,
    entrada: { fechaDeCorte: string; renglones: readonly RenglonValidoDeSaldoInicial[] },
  ): Promise<SaldoInicialCargadoDto> {
    const renglones = entrada.renglones.map(({ rubroId, montoCentavos }) => ({
      rubroId,
      monto: deCentavos(montoCentavos),
    }));
    const total = deCentavos(entrada.renglones.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0));
    const cargado = { cicloId, fechaDeCorte: entrada.fechaDeCorte, renglones, total };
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
