import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CompraYaContada } from '../../../dominio/compra-ya-contada.js';
import { CicloSinSaldoInicialDondeContar } from '../../../dominio/errores-de-ya-contado.js';
import { CompraMarcadaYaContada } from '../../../dominio/eventos-de-ya-contado.js';
import { SaldoInicialSinFechaDeInicio } from '../../../dominio/errores-de-saldo-inicial.js';
import {
  AVISO_SIN_PARTIDA,
  exigirDentroDelPlazo,
  revisarContraElSaldo,
} from '../../../dominio/reglas-de-ya-contado.js';
import type { VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import type {
  AvisoDeYaContado,
  CompraYaContadaDto,
  SolicitudDeCompraYaContada,
} from '../../dto/compra-ya-contada.dto.js';
import type { OrigenLeido } from '../../puertos/asignaciones.js';
import { exigirAccesoAlOrigen, exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { OrigenParaCargar } from '../asignaciones/origen-para-cargar.js';
import { FilasDelSaldoInicial } from '../carga-inicial/filas-del-saldo-inicial.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';
import { datosDeEventoDeYaContado, type DependenciasDeYaContado } from './dependencias-de-ya-contado.js';

type Entrada = { solicitud: SolicitudDeCompraYaContada; vista: VistaDeAsignaciones };

interface Destino {
  ciclo: Ciclo;
  saldoCentavos: number;
  inicio: string;
}

export class MarcarCompraYaContada {
  private readonly origenes: OrigenParaCargar;
  private readonly filas: FilasDelSaldoInicial;

  constructor(private readonly dependencias: DependenciasDeYaContado) {
    this.origenes = new OrigenParaCargar(dependencias.origenes);
    this.filas = new FilasDelSaldoInicial(dependencias.auxiliar);
  }

  /**
   * Registra que toda o parte de una línea de compra ya estaba en el saldo inicial de un ciclo (CU-5g): sale de la
   * bandeja y del gasto, y no se suma al ciclo. Vale con el ciclo cerrado y con la carga cerrada.
   * @throws SinPermisoDeCostos, SinPermisoDelOrigen o RequiereLibroDeCompras si falta acceso.
   * @throws SaldoInicialSinFechaDeInicio, CicloSinSaldoInicialDondeContar, RecursoNoEncontrado.
   * @throws YaContadoFueraDePlazo, YaContadoMayorQueElSaldo, YaContadoSinConfirmar.
   * @throws LineaNoAsignable, ConceptoNoAsignable o AsignacionMayorQueLaLinea si no se puede cargar eso.
   */
  ejecutar(operador: Operador, entrada: Entrada): Promise<CompraYaContadaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      exigirAccesoAlOrigen(entrada.vista, 'linea_de_compra');
      const destino = await this.destino(operador, entrada.solicitud.cicloId);
      const { marca, avisoDelSaldo } = await this.preparar(operador, { destino, solicitud: entrada.solicitud });
      await this.guardar(marca);
      const avisos = await this.avisos(operador, { marca, avisoDelSaldo, inicio: destino.inicio });
      return { ...(await this.dependencias.consultas.obtener(marca.id.valor)), avisos };
    });
  }

  /** El ciclo bloqueado, con su saldo inicial vigente. */
  private async destino(operador: Operador, cicloId: string): Promise<Destino> {
    const inicio = await this.dependencias.fechaDeInicio.obtener(operador);
    if (inicio === null) throw new SaldoInicialSinFechaDeInicio();
    const ciclo = await cicloExistente(this.dependencias.ciclos, cicloId);
    const { vigentes } = await this.filas.delCiclo(cicloId);
    if (vigentes.length === 0) throw new CicloSinSaldoInicialDondeContar();
    const saldoCentavos = vigentes.reduce((suma, renglon) => suma + renglon.montoCentavos, 0);
    return { ciclo, saldoCentavos, inicio };
  }

  private async preparar(
    operador: Operador,
    { destino, solicitud }: { destino: Destino; solicitud: SolicitudDeCompraYaContada },
  ) {
    const origen = await this.origenes.bloqueado('linea_de_compra', solicitud.lineaId);
    const meses = await this.dependencias.configuracion.meses(operador);
    exigirDentroDelPlazo(origen.fecha, { inicio: destino.inicio, meses });
    const montoCentavos = aCentavos(solicitud.monto);
    const { localidadId } = destino.ciclo.instantanea();
    const disponibleCentavos = await this.origenes.exigirReglas(origen, { localidadId, montoCentavos });
    const avisoDelSaldo = await this.contraElSaldo(operador, { destino, solicitud, montoCentavos });
    const iva = await this.origenes.ivaDeLaParte(origen, { montoCentavos, disponibleCentavos });
    return { marca: this.marca(operador, { destino, origen, montoCentavos, iva }), avisoDelSaldo };
  }

  private async contraElSaldo(
    operador: Operador,
    entrada: { destino: Destino; solicitud: SolicitudDeCompraYaContada; montoCentavos: number },
  ): Promise<string | null> {
    const { configuracion, repositorio } = this.dependencias;
    const { destino, solicitud, montoCentavos } = entrada;
    const yaMarcadoCentavos = await repositorio.marcadoVigente(solicitud.cicloId);
    return revisarContraElSaldo(
      { saldoCentavos: destino.saldoCentavos, yaMarcadoCentavos, montoCentavos },
      { modo: await configuracion.alPasarDelSaldo(operador), confirmado: solicitud.confirmarMayorQueElSaldo },
    );
  }

  private marca(
    operador: Operador,
    entrada: { destino: Destino; origen: OrigenLeido; montoCentavos: number; iva: number },
  ): CompraYaContada {
    const { destino, origen, montoCentavos, iva } = entrada;
    const { id, localidadId } = destino.ciclo.instantanea();
    return CompraYaContada.registrar(Identificador.desde<'Empresa'>(operador.empresaId), {
      localidadId,
      cicloId: id.valor,
      lineaDeDocumentoId: origen.id,
      documentoDeCompraId: origen.documentoId as string,
      conceptoDeGastoId: origen.conceptoId,
      fechaDelOrigen: origen.fecha,
      montoCentavos,
      ivaNoAcreditableCentavos: iva,
    });
  }

  private async guardar(marca: CompraYaContada): Promise<void> {
    const { repositorio, consultas, publicadorDeEventos } = this.dependencias;
    await repositorio.agregar(marca);
    const documento = await consultas.documentoDe(marca.instantanea().documentoDeCompraId);
    await publicadorDeEventos.publicar([new CompraMarcadaYaContada(datosDeEventoDeYaContado(marca, documento))]);
  }

  /** Sin partida automática si la contabilidad empezó después de la fecha que le tocaría. */
  private async avisos(
    operador: Operador,
    { marca, avisoDelSaldo, inicio }: { marca: CompraYaContada; avisoDelSaldo: string | null; inicio: string },
  ): Promise<AvisoDeYaContado[]> {
    const avisos: AvisoDeYaContado[] = [];
    if (avisoDelSaldo) avisos.push({ codigo: 'ya_contado_pasa_del_saldo_inicial', mensaje: avisoDelSaldo });
    const inicioContable = await this.dependencias.fechaDeInicioContable.obtener(operador);
    const { fechaDelOrigen } = marca.instantanea();
    const efecto = fechaDelOrigen > inicio ? fechaDelOrigen : inicio;
    if (inicioContable !== null && efecto < inicioContable)
      avisos.push({ codigo: 'ya_contado_sin_partida', mensaje: AVISO_SIN_PARTIDA });
    return avisos;
  }
}
