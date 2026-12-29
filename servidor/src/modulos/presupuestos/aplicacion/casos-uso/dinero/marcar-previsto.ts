import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { piezasPendientes } from '../../../dominio/dinero/armar-dinero.js';
import type { DatosDelDinero } from '../../../dominio/dinero/entrada.js';
import type { AccionDeSeguimiento } from '../../../dominio/dinero/seguimiento.js';
import { CambioDePresupuestoRechazado, PresupuestoInvalido } from '../../../dominio/errores-de-presupuestos.js';
import { esPrimerDiaDeMes } from '../../../dominio/meses.js';
import type { RepositorioDeDinero, SeguimientoNuevo } from '../../puertos/repositorio-de-dinero.js';
import type { LectorDeDatosDelDinero } from './leer-datos.js';

export interface DependenciasDeMarcas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  repositorio: RepositorioDeDinero;
  lector: LectorDeDatosDelDinero;
}

export interface SolicitudDeMarca {
  renglonId: string;
  accion: AccionDeSeguimiento;
  /** Sin monto, todo lo que falta del renglón. */
  monto?: string | null | undefined;
  mesNuevo?: string | null | undefined;
  claveDeIdempotencia?: string | null | undefined;
}

export interface Marca {
  solicitud: SolicitudDeMarca;
  permisos: ReadonlySet<string>;
}

/** Cuántos meses bastan para hallar cualquier renglón principal. */
const TODOS_LOS_MESES = 240;

function faltaDe(datos: DatosDelDinero, renglonId: string): number {
  return piezasPendientes(datos)
    .filter((pieza) => pieza.renglonId === renglonId)
    .reduce((total, pieza) => total + pieza.pendiente, 0);
}

export class MarcarPrevisto {
  constructor(private readonly dependencias: DependenciasDeMarcas) {}

  /**
   * «Ya se hizo», mover o quitar lo previsto. No cambia el presupuesto: solo cuándo se espera el dinero.
   * @throws CambioDePresupuestoRechazado si de ese renglón ya no falta nada o falta menos de lo pedido.
   * @throws PresupuestoInvalido si el mes al que se mueve no sirve.
   */
  ejecutar(operador: Operador, { solicitud, permisos }: Marca): Promise<void> {
    const { unidadDeTrabajo, repositorio, lector } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.tomarTurno(operador.empresaId);
      const clave = solicitud.claveDeIdempotencia;
      if (clave && (await repositorio.yaAnotado(clave))) return;
      const datos = await lector.leer(operador, { meses: TODOS_LOS_MESES, permisos });
      await this.enCurso(solicitud, datos);
    });
  }

  /** La marca, con los datos ya leídos y dentro de la transacción de quien llama. */
  async enCurso(solicitud: SolicitudDeMarca, datos: DatosDelDinero): Promise<void> {
    await this.anotar(this.marcaValida(solicitud, datos));
  }

  private marcaValida(solicitud: SolicitudDeMarca, datos: DatosDelDinero): SeguimientoNuevo {
    const { renglonId, accion, monto } = solicitud;
    const falta = faltaDe(datos, renglonId);
    if (falta === 0) throw new CambioDePresupuestoRechazado('De ese renglón ya no falta nada en el dinero por mes.');
    const centavos = monto ? aCentavos(monto) : falta;
    if (centavos <= 0 || centavos > falta)
      throw new CambioDePresupuestoRechazado(`El monto debe ser mayor que cero y hasta Q${deCentavos(falta)}.`);
    const mesNuevo = accion === 'mover' ? this.mesValido(solicitud.mesNuevo, datos.hoy) : null;
    return { renglonId, accion, centavos, mesNuevo, claveDeIdempotencia: solicitud.claveDeIdempotencia ?? null };
  }

  private mesValido(mes: string | null | undefined, hoy: string): string {
    if (!mes || !esPrimerDiaDeMes(mes) || mes < `${hoy.slice(0, 7)}-01`)
      throw new PresupuestoInvalido('Elija este mes o uno posterior.');
    return mes;
  }

  private async anotar(marca: SeguimientoNuevo): Promise<void> {
    const { repositorio, auditoria } = this.dependencias;
    const id = await repositorio.agregarSeguimiento(marca);
    // Mover no quita nada; «Ya se hizo» y quitar sacan dinero de la cuenta y dejan rastro.
    if (marca.accion === 'mover') return;
    const { claveDeIdempotencia: _, centavos, ...datos } = marca;
    await auditoria.registrar({
      recurso: 'presupuestos.dinero',
      registroId: id,
      accion: 'anular',
      anterior: { ...datos, monto: deCentavos(centavos) },
    });
  }
}
