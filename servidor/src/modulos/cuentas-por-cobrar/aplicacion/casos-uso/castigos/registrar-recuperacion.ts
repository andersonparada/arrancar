import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import {
  exigirFechaDeCastigo,
  exigirMontoDeRecuperacion,
  exigirRecuperableA,
  type Castigo,
} from '../../../dominio/castigo.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { RecuperacionRegistrada } from '../../../dominio/eventos-de-castigos.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import { datosDeLaRecuperacion } from '../../apoyo/castigos/datos-de-los-eventos.js';
import type { DependenciasDeCastigos } from '../../apoyo/castigos/dependencias-de-castigos.js';
import { bloquearCastigoVigente, leerCastigo } from '../../apoyo/castigos/leer-castigo.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import type { CastigoDto } from '../../dto/castigo.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeRecuperacion {
  castigoId: string;
  monto: string;
  motivo: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
}

/**
 * Recupera parte de lo castigado (§8.7 de cartera): reabre el saldo del cargo por ese monto para que el cobro se anote
 * como cualquier otro. No genera débito de IVA.
 */
export class RegistrarRecuperacion extends CasoDeUsoConFuncion<PeticionDeRecuperacion, CastigoDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado, MotivoInvalido, CastigoNoVigente, MontoDeCastigoInvalido,
   * RecuperacionExcedeElCastigo, FechaDeAplicacionInvalida, FechaAnteriorAlInicio
   */
  protected async correr(operador: Operador, pedido: PeticionDeRecuperacion): Promise<CastigoDto> {
    const motivo = motivoValido(pedido.motivo);
    const bloqueado = await bloquearCastigoVigente(this.dependencias, pedido.castigoId);
    const { castigo, documento } = bloqueado;
    const montoCentavos = aCentavos(pedido.monto);
    const { castigos, libro, publicadorEventos } = this.dependencias;
    exigirMontoDeRecuperacion(castigo, montoCentavos, await castigos.recuperaciones([castigo.id]));
    const fecha = await this.fechaDe(operador, pedido, { castigo, documento });
    const nueva = { id: crypto.randomUUID(), castigoId: castigo.id, fecha, montoCentavos, motivo };
    const recuperacion = await castigos.agregarRecuperacion(nueva);
    if (documento.documentoId) await libro.marcar(operador, documento.documentoId, true);
    const datos = datosDeLaRecuperacion(operador, recuperacion, bloqueado);
    await publicadorEventos.publicar([new RecuperacionRegistrada(datos)]);
    return leerCastigo(this.dependencias, operador, castigo.id);
  }

  private async fechaDe(
    operador: Operador,
    pedido: PeticionDeRecuperacion,
    { castigo, documento }: { castigo: Castigo; documento: DocumentoPorCobrar },
  ): Promise<string> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    exigirFechaDeCastigo(fecha, hoy, [castigo.fecha]);
    const desde = await this.dependencias.cabida.enElCastigo(castigo.id, aCentavos(pedido.monto), hoy);
    exigirRecuperableA(fecha, desde);
    const deudaInicial = hayDeSaldoInicial([documento]);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, deudaInicial });
    return fecha;
  }
}
