import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { SaldoInicialSinFechaDeInicio } from '../../../dominio/errores-de-saldo-inicial.js';
import { YaContadoFueraDePlazo } from '../../../dominio/errores-de-ya-contado.js';
import { dentroDelPlazo } from '../../../dominio/reglas-de-ya-contado.js';
import type { VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import type { CicloConSaldoDto, OpcionesDeYaContadoDto } from '../../dto/compra-ya-contada.dto.js';
import type { CicloConSaldoInicial } from '../../puertos/compras-ya-contadas.js';
import { exigirAccesoAlOrigen, exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { OrigenParaCargar } from '../asignaciones/origen-para-cargar.js';
import { FilasDelSaldoInicial } from '../carga-inicial/filas-del-saldo-inicial.js';
import type { DependenciasDeYaContado } from './dependencias-de-ya-contado.js';

type Entrada = { lineaId: string; vista: VistaDeAsignaciones };

/** Lo que la ventana necesita saber antes de marcar una línea; no escribe nada. */
export class ObtenerOpcionesDeYaContado {
  private readonly origenes: OrigenParaCargar;
  private readonly filas: FilasDelSaldoInicial;

  constructor(private readonly dependencias: DependenciasDeYaContado) {
    this.origenes = new OrigenParaCargar(dependencias.origenes);
    this.filas = new FilasDelSaldoInicial(dependencias.auxiliar);
  }

  /**
   * @throws SinPermisoDeCostos, SinPermisoDelOrigen, RequiereLibroDeCompras, SaldoInicialSinFechaDeInicio.
   * @throws RecursoNoEncontrado o LineaNoAsignable si la línea no sirve.
   */
  ejecutar(operador: Operador, { lineaId, vista }: Entrada): Promise<OpcionesDeYaContadoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(vista);
      exigirAccesoAlOrigen(vista, 'linea_de_compra');
      const inicio = await this.dependencias.fechaDeInicio.obtener(operador);
      if (inicio === null) throw new SaldoInicialSinFechaDeInicio();
      return this.opciones(operador, { lineaId, inicio });
    });
  }

  private async opciones(
    operador: Operador,
    { lineaId, inicio }: { lineaId: string; inicio: string },
  ): Promise<OpcionesDeYaContadoDto> {
    const { configuracion, cargaInicial, mesesContables } = this.dependencias;
    const origen = await this.origenes.bloqueado('linea_de_compra', lineaId);
    const asignado = await this.dependencias.origenes.asignadoVigente('linea_de_compra', lineaId);
    const meses = await configuracion.meses(operador);
    const fechaDeEfecto = origen.fecha > inicio ? origen.fecha : inicio;
    return {
      porAsignar: deCentavos(Math.max(origen.costoCentavos - asignado, 0)),
      conIva: origen.ivaNoAcreditableCentavos > 0,
      alPasarDelSaldo: await configuracion.alPasarDelSaldo(operador),
      impedimento: dentroDelPlazo(origen.fecha, { inicio, meses }) ? null : new YaContadoFueraDePlazo(meses).message,
      cargaCerrada: (await cargaInicial.obtener(operador)).cerrada,
      fechaDeEfecto,
      primerDiaAbierto: await mesesContables.primerDiaAbierto(operador, fechaDeEfecto),
      ciclos: await this.ciclos(origen.localidadId),
    };
  }

  /** Solo los de la localidad del gasto, si la compra ya la dice. */
  private async ciclos(localidadId: string | null): Promise<CicloConSaldoDto[]> {
    const ciclos: CicloConSaldoDto[] = [];
    for (const ciclo of await this.dependencias.consultas.ciclosConSaldo()) {
      if (localidadId !== null && ciclo.localidadId !== localidadId) continue;
      const conSaldo = await this.conSaldo(ciclo);
      if (conSaldo) ciclos.push(conSaldo);
    }
    return ciclos;
  }

  private async conSaldo(ciclo: CicloConSaldoInicial): Promise<CicloConSaldoDto | null> {
    const { repositorio, referencias } = this.dependencias;
    const { vigentes } = await this.filas.delCiclo(ciclo.cicloId);
    if (vigentes.length === 0) return null;
    const renglones = [];
    for (const { rubroId, montoCentavos } of vigentes)
      renglones.push({ rubroNombre: await referencias.nombreDeRubro(rubroId), monto: deCentavos(montoCentavos) });
    return {
      ...ciclo,
      fechaDeCorte: vigentes[0]!.fecha,
      saldo: deCentavos(vigentes.reduce((suma, renglon) => suma + renglon.montoCentavos, 0)),
      yaMarcado: deCentavos(await repositorio.marcadoVigente(ciclo.cicloId)),
      renglones,
    };
  }
}
