import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirCupoDeRenglones, type Presupuesto } from '../../../dominio/presupuesto.js';
import { Renglon } from '../../../dominio/renglon.js';
import type { PresupuestoConRenglonesDto, SolicitudDeLote, SolicitudDeRenglon } from '../../dto/presupuesto.dto.js';
import { huellaDe, type Idempotencia } from '../cambios/comun-de-cambios.js';
import { ClaveDeCambioReutilizada } from '../../errores-de-cambios.js';
import { auditarRenglonQuitado } from './auditar-renglon-quitado.js';
import { presupuestoExistente } from '../presupuestos/dependencias-de-presupuestos.js';
import {
  exigirRubroActivo,
  renglonDe,
  renglonLeido,
  type DependenciasDeRenglones,
} from './dependencias-de-renglones.js';

interface Solicitud {
  presupuestoId: string;
  solicitud: SolicitudDeLote;
}

interface Envio {
  datos: SolicitudDeRenglon[];
  idempotencia: Idempotencia | null;
}

function idempotenciaDe(presupuestoId: string, { agregar, quitar, claveDeIdempotencia: clave }: SolicitudDeLote) {
  return clave ? { clave, huella: huellaDe([presupuestoId, agregar, quitar]) } : null;
}

export class GuardarRenglonesEnLote {
  constructor(private readonly dependencias: DependenciasDeRenglones) {}

  /**
   * Quita y agrega varios renglones de un borrador en una sola transacción: lo que se escribe «cada mes» entra entero
   * o no entra. Lo quitado queda en la auditoría.
   * @throws PresupuestoNoEditable, PresupuestoInvalido o RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, { presupuestoId, solicitud }: Solicitud): Promise<PresupuestoConRenglonesDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, presupuestoId);
      const idempotencia = idempotenciaDe(presupuestoId, solicitud);
      if (await this.yaEntro(idempotencia)) return consultas.obtener(presupuestoId);
      presupuesto.exigirBorrador();
      for (const renglonId of new Set(solicitud.quitar)) await this.quitar(presupuestoId, renglonId);
      await this.agregar(operador, presupuesto, { datos: solicitud.agregar, idempotencia });
      return consultas.obtener(presupuestoId);
    });
  }

  /** @throws ClaveDeCambioReutilizada si la clave ya se usó con otros datos. */
  private async yaEntro(idempotencia: Idempotencia | null): Promise<boolean> {
    const huella = idempotencia ? await this.dependencias.renglones.huellaDeEnvio(idempotencia.clave) : null;
    if (huella === null) return false;
    if (huella !== idempotencia!.huella) throw new ClaveDeCambioReutilizada();
    return true;
  }

  private async quitar(presupuestoId: string, renglonId: string): Promise<void> {
    const { renglones, auditoria } = this.dependencias;
    const renglon = await renglonDe(this.dependencias, { presupuestoId, renglonId });
    const anterior = await renglonLeido(this.dependencias, presupuestoId, renglonId);
    await renglones.eliminar(renglon);
    await auditarRenglonQuitado(auditoria, presupuestoId, anterior);
  }

  private async agregar(operador: Operador, presupuesto: Presupuesto, envio: Envio): Promise<void> {
    const { datos, idempotencia } = envio;
    if (datos.length === 0) return;
    const { renglones, rubros } = this.dependencias;
    const contexto = {
      empresaId: Identificador.desde<'Empresa'>(operador.empresaId),
      presupuestoId: presupuesto.id.valor,
    };
    const nuevos = datos.map((renglon) => Renglon.crear(contexto, renglon));
    datos.forEach((renglon) => presupuesto.exigirMes(renglon.mes));
    for (const rubroId of new Set(datos.map((renglon) => renglon.rubroId))) await exigirRubroActivo(rubros, rubroId);
    exigirCupoDeRenglones(await renglones.contar(presupuesto.id.valor), nuevos.length);
    await renglones.agregar(nuevos, idempotencia);
  }
}
