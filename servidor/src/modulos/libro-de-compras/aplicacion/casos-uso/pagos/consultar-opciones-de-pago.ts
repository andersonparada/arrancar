import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { SentidoDelPago } from '../../../dominio/pago-de-documento.js';
import type {
  ModulosDelPago,
  MovimientoDisponibleDto,
  MovimientosDisponibles,
} from '../../puertos/puertos-de-pagos.js';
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
}

export interface ConsultaDeOpcionesDePago {
  sentido: SentidoDelPago;
  buscar?: string | undefined;
  /** Si el usuario tiene `bancos.movimientos.ver`. */
  verMovimientos: boolean;
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  datosFiscalesDeEmpresa: RepositorioDeDatosFiscalesDeEmpresa;
  modulosDelPago: ModulosDelPago;
  disponibles: MovimientosDisponibles;
  reloj: Reloj;
}

/** Lo que las preguntas del pago necesitan saber de la empresa. */
export class ConsultarOpcionesDePago {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, consulta: ConsultaDeOpcionesDePago): Promise<OpcionesDePagoDto> {
    const { unidadDeTrabajo, datosFiscalesDeEmpresa, modulosDelPago, disponibles, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const mes = `${(await reloj.hoy(operador)).slice(0, 7)}-01`;
      const vigencia = await datosFiscalesDeEmpresa.vigenteEn(operador.empresaId, mes);
      const { bancos } = await modulosDelPago.activos(operador);
      const lista =
        bancos && consulta.verMovimientos
          ? await disponibles.listar(consulta.sentido, consulta.buscar)
          : { movimientos: [], hayMas: false };
      return {
        tipoDePersona: vigencia?.instantanea().tipoDePersona ?? null,
        ...lista,
        sinAccesoAlBanco: bancos && !consulta.verMovimientos,
      };
    });
  }
}
