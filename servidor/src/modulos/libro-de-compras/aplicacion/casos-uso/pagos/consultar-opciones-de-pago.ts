import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { SentidoDelPago } from '../../../dominio/pago-de-documento.js';
import type {
  ModulosDelPago,
  MovimientoDisponibleDto,
  MovimientosDisponibles,
} from '../../puertos/puertos-de-pagos.js';
import type { DineroGuardadoDeVentas } from '../../puertos/puertos-del-dinero-guardado.js';
import type { RepositorioDeDatosFiscalesDeEmpresa } from '../../puertos/repositorios-de-datos-fiscales.js';

export interface OpcionesDePagoDto {
  /** Decide si se ofrece «El dueño» o «Un socio»; `null` si falta decirlo en los datos de la empresa. */
  tipoDePersona: 'individual' | 'juridica' | null;
  /** Con Bancos activo, los cheques, transferencias o créditos con que se puede contestar «Banco». */
  movimientos: MovimientoDisponibleDto[];
  /** Si quedaron movimientos fuera de la lista: se encuentran buscando. */
  hayMas: boolean;
  /** Bancos está activo, pero este usuario no puede ver sus movimientos. */
  sinAccesoAlBanco: boolean;
  /** Para el efectivo (LC-DP-9): si se pregunta de dónde salió y si este usuario puede sacarlo. */
  dineroGuardado: { lleva: boolean; conCajas: boolean; puedeSacar: boolean };
}

export interface ConsultaDeOpcionesDePago {
  sentido: SentidoDelPago;
  buscar?: string | undefined;
  /** Si el usuario tiene `bancos.movimientos.ver`. */
  verMovimientos: boolean;
  /** Si el usuario tiene `cuentas-por-cobrar.salidas-de-valores.crear`. */
  puedeSacar: boolean;
  /** El día del pago; hoy si falta. */
  fecha?: string | undefined;
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  datosFiscalesDeEmpresa: RepositorioDeDatosFiscalesDeEmpresa;
  modulosDelPago: ModulosDelPago;
  disponibles: MovimientosDisponibles;
  reloj: Reloj;
  dinero: Pick<DineroGuardadoDeVentas, 'estadoDe'>;
}

/** Lo que las preguntas del pago necesitan saber de la empresa. */
export class ConsultarOpcionesDePago {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, consulta: ConsultaDeOpcionesDePago): Promise<OpcionesDePagoDto> {
    const { unidadDeTrabajo, datosFiscalesDeEmpresa, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const vigencia = await datosFiscalesDeEmpresa.vigenteEn(operador.empresaId, `${hoy.slice(0, 7)}-01`);
      return {
        tipoDePersona: vigencia?.instantanea().tipoDePersona ?? null,
        ...(await this.delBanco(operador, consulta)),
        dineroGuardado: await this.delGuardado(operador, consulta, consulta.fecha ?? hoy),
      };
    });
  }

  private async delBanco(operador: Operador, { sentido, buscar, verMovimientos }: ConsultaDeOpcionesDePago) {
    const { modulosDelPago, disponibles } = this.dependencias;
    const { bancos } = await modulosDelPago.activos(operador);
    const lista =
      bancos && verMovimientos ? await disponibles.listar(sentido, buscar) : { movimientos: [], hayMas: false };
    return { ...lista, sinAccesoAlBanco: bancos && !verMovimientos };
  }

  private async delGuardado(operador: Operador, { puedeSacar }: ConsultaDeOpcionesDePago, fecha: string) {
    const estado = await this.dependencias.dinero.estadoDe(operador, fecha);
    const lleva = estado?.llevaDineroGuardado === true;
    return { lleva, conCajas: estado?.conCajasDeTurno === true, puedeSacar };
  }
}
