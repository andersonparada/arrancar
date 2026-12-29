import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { etiquetaDeClave, mesesHasta } from '../../../dominio/cierre/calendario-de-cierre.js';
import { MotivoDeCierreRequerido, RevisionCambio } from '../../../dominio/cierre/errores-de-cierre.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import { MES_DE_CIERRE, type ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { EjercicioCerradoDto } from '../../dto/ejercicio.dto.js';
import type { ConstanciaDeEjercicio } from '../../puertos/puertos-de-ejercicios.js';
import { saldosParaAuditoria, type PedidoDeCierre } from '../cierre/cerrar-periodo.js';
import { RECURSO_DE_PERIODOS } from '../cierre/dependencias-de-cierre.js';
import { ArmadorDelCierre, type CierreArmado } from './armador-del-cierre.js';
import type { DependenciasDeEjercicios } from './dependencias-de-ejercicios.js';
import { PartidasDelEjercicio } from './partidas-del-ejercicio.js';

const REEMPLAZADA = 'Reemplazada por la partida que calcula el cierre del año';

interface Asentadas {
  partidaDeCierreId: string | null;
  partidaDeTrasladoId: string | null;
}

/**
 * Cierra un año (`ejercicios.cerrar` y `reportes.ver`) en una sola transacción (§4.4): vuelve a armar la revisión, la
 * compara con la que vio quien cierra, contabiliza la partida de cierre y el traslado, guarda la constancia, cierra el
 * período 13 y lo audita.
 */
export class CerrarEjercicio {
  private readonly armador: ArmadorDelCierre;
  private readonly partidas: PartidasDelEjercicio;

  constructor(private readonly dependencias: DependenciasDeEjercicios) {
    this.armador = new ArmadorDelCierre(dependencias);
    this.partidas = new PartidasDelEjercicio(dependencias);
  }

  /**
   * @throws ContabilidadSinIniciar, PeriodoAnteriorAlInicio, los de los faltantes (§4.2), RevisionCambio,
   * MotivoDeCierreRequerido.
   */
  ejecutar(operador: Operador, ejercicio: number, pedido: PedidoDeCierre): Promise<EjercicioCerradoDto> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await inicios.bloquearContabilizacion();
      await this.prepararPeriodos(ejercicio);
      const armado = await this.armador.armar(operador, ejercicio);
      this.exigirCerrable(armado, pedido);
      const asentadas = await this.asentar(operador, ejercicio, armado);
      const constancia = await this.dependencias.constancias.agregar(datosDeConstancia(ejercicio, armado, asentadas));
      await this.cerrarEl13(operador, { constancia, armado, motivo: pedido.motivo?.trim() || null });
      return aCerrado(constancia);
    });
  }

  /** Asegura los meses y bloquea la fila del 13 antes de revisar: quien escriba en ella espera. */
  private async prepararPeriodos(ejercicio: number): Promise<void> {
    const { inicios, periodos } = this.dependencias;
    const inicio = await inicios.obtener('compartido');
    if (!inicio) throw new ContabilidadSinIniciar();
    const el13 = { ejercicio, mes: MES_DE_CIERRE };
    await periodos.asegurarMeses(mesesHasta(el13, inicio.fecha));
    await periodos.bloquear(el13);
  }

  private exigirCerrable(armado: CierreArmado, pedido: PedidoDeCierre): void {
    const [faltante] = armado.faltantes;
    if (faltante) throw faltante;
    if (armado.huella !== pedido.huella) throw new RevisionCambio(armado.huella);
    if (armado.exigeMotivo && !pedido.motivo?.trim()) throw new MotivoDeCierreRequerido();
  }

  private async asentar(operador: Operador, ejercicio: number, armado: CierreArmado): Promise<Asentadas> {
    for (const id of await this.dependencias.delEjercicio.cierresContabilizados(ejercicio)) {
      await this.partidas.anular(operador, id, REEMPLAZADA);
    }
    const ids: Asentadas = { partidaDeCierreId: null, partidaDeTrasladoId: null };
    for (const calculada of armado.calculo!.partidas) {
      const id = await this.partidas.asentar(operador, calculada);
      ids[calculada.tipo === 'cierre' ? 'partidaDeCierreId' : 'partidaDeTrasladoId'] = id;
    }
    return ids;
  }

  private async cerrarEl13(
    operador: Operador,
    datos: { constancia: ConstanciaDeEjercicio; armado: CierreArmado; motivo: string | null },
  ): Promise<void> {
    const { periodos, saldos, diario } = this.dependencias;
    const { constancia, armado, motivo } = datos;
    const clave: ClaveDePeriodo = { ejercicio: constancia.ejercicio, mes: MES_DE_CIERRE };
    const del13 = await saldos.calcular(clave);
    await saldos.guardar(clave, del13);
    const partidasNumeradas = await diario.numerar(clave);
    const revision = revisionGuardada(armado);
    await periodos.marcarCerrado(clave, { usuarioId: operador.usuarioId, ahora: new Date(), revision, motivo });
    const anterior = { periodo: etiquetaDeClave(clave), revision, partidasNumeradas, constancia };
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PERIODOS,
      registroId: `${operador.empresaId}:${etiquetaDeClave(clave)}`,
      accion: 'cerrar',
      anterior: { ...anterior, saldos: saldosParaAuditoria(del13) },
      motivo,
    });
  }
}

/** Lo que queda guardado con el período: sin los textos que solo se dicen al revisar. */
const revisionGuardada = ({ hallazgos, cifras, huella }: CierreArmado) => ({
  hallazgos: hallazgos.map(({ soloAlRevisar: _, ...hallazgo }) => hallazgo),
  cifras,
  huella,
});

function datosDeConstancia(ejercicio: number, armado: CierreArmado, asentadas: Asentadas) {
  const calculo = armado.calculo!;
  const { tipoDePersona, regimenIva, regimenIsr } = armado.foto;
  return {
    ejercicio,
    ...asentadas,
    tipoDePersona,
    regimenIva,
    regimenIsr,
    destino: calculo.traslado.destino,
    resultadoCentavos: calculo.resultadoCentavos,
    resultadoDeAnterioresCentavos: calculo.deEjerciciosAnterioresCentavos,
    resultadoNetoDeLaAperturaCentavos: calculo.resultadoNetoDeLaAperturaCentavos,
    isrRegistradoCentavos: calculo.isrCentavos,
    retirosTrasladadosCentavos: calculo.traslado.retirosTrasladadosCentavos,
  };
}

const aCerrado = (constancia: ConstanciaDeEjercicio): EjercicioCerradoDto => ({
  ejercicio: constancia.ejercicio,
  partidaDeCierreId: constancia.partidaDeCierreId,
  partidaDeTrasladoId: constancia.partidaDeTrasladoId,
  destino: constancia.destino,
  resultado: deCentavos(constancia.resultadoCentavos),
});
