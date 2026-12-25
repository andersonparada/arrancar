import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import type { EntregaDeAnticipo } from '../../../dominio/entregas/datos-de-entrega.js';
import {
  AnticipoConMovimientos,
  AnticipoYaDescontado,
  EntregaNoEstaMarcada,
} from '../../../dominio/errores-de-entrega.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { exigirMotivoDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { RepositorioDeCondonaciones } from '../../puertos/puertos-de-condonaciones.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import { publicarAnticipoAnulado } from '../descuentos/eventos-de-anticipos.js';
import { exigirMontosParaPagar, fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import {
  retiroYAnticipoParaModificar,
  type AnticipoDelRetiro,
  type DependenciasDeEntregas,
} from './dependencias-de-entregas.js';
import { dejarRastroDeDeshacer, revisarQuienDeshace } from './separacion-al-deshacer.js';

export type DependenciasDeDeshacerEntrega = DependenciasDeEntregas & {
  condonaciones: Pick<RepositorioDeCondonaciones, 'hayDe'>;
};

type Datos = AnticipoDelRetiro & { motivo: string; vista: VistaDeMontos };

interface Deshecho {
  retiro: RetiroDePlanilla;
  descuento: DescuentoProgramado;
  antes: DescuentoDto;
  entrega: EntregaDeAnticipo;
  motivo: string;
  fecha: string;
}

const tieneMovimientos = ({ estado, abonado, reintegrado, reintegradoPorPagar }: DescuentoDto): boolean =>
  estado !== 'vigente' || [abonado, reintegrado, reintegradoPorPagar].some((monto) => aCentavos(monto ?? '0') > 0);

/**
 * El custodio marcó como entregado un anticipo que la persona no recibió: con el retiro abierto, vuelve a «asignado, por
 * entregar» y el efectivo sigue a cargo del custodio. La marca anterior se conserva en una entrega sin vigencia y en la
 * auditoría, y la partida del anticipo se reversa con la fecha de hoy.
 */
export class DeshacerEntregaDeAnticipo {
  constructor(private readonly dependencias: DependenciasDeDeshacerEntrega) {}

  /**
   * @throws MontosSinPermiso, MotivoDePagoInvalido, RecursoNoEncontrado, RetiroNoAbierto, EntregaNoEstaMarcada,
   *   AnticipoYaDescontado, AnticipoConMovimientos, PeriodoContableCerrado y QuienMarcoNoDeshace.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<{ advertencias: AvisoDePago[] }> {
    exigirMontosParaPagar(datos.vista);
    const motivo = exigirMotivoDePago(datos.motivo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const revisado = await this.revisar(operador, datos);
      const { antes, retiro } = revisado;
      const propio = [retiro.custodioUsuarioId, antes.registradoPor].includes(operador.usuarioId);
      const conflicto = await revisarQuienDeshace(this.dependencias, { operador, conflicto: propio, retiro });
      const fecha = await fechaDeOperacion(this.dependencias, operador, null);
      await this.deshacer(operador, { ...revisado, motivo, fecha });
      const aviso = { operador, recurso: RECURSO_DE_DESCUENTOS, registroId: antes.id, motivo };
      return { advertencias: conflicto ? [await dejarRastroDeDeshacer(this.dependencias.auditoria, aviso)] : [] };
    });
  }

  private async revisar(operador: Operador, datos: Datos) {
    const { entregas, consultasDeDescuentos, condonaciones } = this.dependencias;
    const bloqueados = await retiroYAnticipoParaModificar(this.dependencias, datos);
    const { retiro, antes } = bloqueados;
    const entrega = await entregas.vigenteDe(antes.id);
    if (entrega?.retiroId !== retiro.id || entrega.entregadoEn === null) throw new EntregaNoEstaMarcada();
    if (await consultasDeDescuentos.tieneAplicaciones(antes.id)) throw new AnticipoYaDescontado();
    if (tieneMovimientos(antes) || (await condonaciones.hayDe(antes.id))) throw new AnticipoConMovimientos();
    return { ...bloqueados, entrega };
  }

  private async deshacer(operador: Operador, datos: Deshecho): Promise<void> {
    const { descuento, antes, entrega, motivo } = datos;
    const { auditoria, descuentos } = this.dependencias;
    const { entregadoEn, entregadoPor, constancia } = entrega;
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: antes.id,
      accion: 'corregir',
      anterior: { ...antes, entrega: { entregadoEn, entregadoPor, constancia } },
      motivo,
    });
    await this.volverAAsignar(operador, datos);
    descuento.deshacerPago();
    await descuentos.guardar(descuento);
    await this.informar(operador, datos);
  }

  /** Primero se quita la vigencia y después nace la otra: solo puede haber una vigente por anticipo. */
  private async volverAAsignar(operador: Operador, { descuento, entrega, motivo }: Deshecho): Promise<void> {
    const { entregas } = this.dependencias;
    const deshecha = { deshechaEn: new Date(), deshechaPor: operador.usuarioId, motivoDeDeshacer: motivo };
    await entregas.deshacer(entrega.id, deshecha);
    const { localidadId, grupoDePagoId } = descuento.instantanea();
    const sinEntregar = { entregadoEn: null, entregadoPor: null, constancia: null };
    const nueva = { ...entrega, ...sinEntregar, id: Identificador.nuevo().valor, vigente: true };
    await entregas.agregar(nueva, { empresaId: operador.empresaId, localidadId, grupoDePagoId });
  }

  private async informar(operador: Operador, { antes, fecha }: Deshecho): Promise<void> {
    const { eventos, bancos, consultasDeDescuentos } = this.dependencias;
    const anulacion = {
      fechaDeAnulacion: fecha,
      anulacionEnBancos: null,
      tipo: 'reversion' as const,
      saldoCondonadoCentavos: 0,
      entregaDeshecha: true as const,
    };
    await publicarAnticipoAnulado(
      { eventos, bancos, consultas: consultasDeDescuentos },
      { operador, antes, anulacion },
    );
  }
}
