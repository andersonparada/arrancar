import { numeroConAnio } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { avisosDeArchivoDeBanca, type AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { PagoDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { EntregaNoPosible } from '../../../dominio/pagos/errores-de-pago.js';
import type { CuentaBancariaDelTrabajador } from '../../puertos/puertos-de-pagos.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { exigirAlcanceCompletoDelPago } from './alcance-del-pago.js';
import {
  exigirMontosParaPagar,
  pagoParaModificar,
  RECURSO_DE_PAGOS,
  type DependenciasDePagos,
} from './dependencias-de-pagos.js';

/** Un renglón del archivo para la banca en línea: a quién y a qué cuenta se transfiere, con la cuenta completa. */
export interface RenglonDeBanca {
  nombre: string;
  banco: string;
  tipoDeCuenta: string | null;
  numeroDeCuenta: string;
  monto: string;
}

/** La lista para cargar en la banca en línea, con los controles que el banco pide: total y número de registros. */
export interface ArchivoDeBancaDto {
  pagoId: string;
  numeroDelPago: string;
  registros: number;
  total: string;
  renglones: RenglonDeBanca[];
  /** Avisos S1 con la cuenta de hoy: cuenta cambiada desde el pago o repetida. No bloquean: quien carga el archivo decide. */
  avisos: AvisoDePago[];
}

/**
 * Arma la lista de una transferencia para la banca en línea (fase 1 de §3.12: un reporte; el formato de cada banco es de
 * la fase 2). Lleva las cuentas completas, así que exige `planilla.trabajadores.cuenta-bancaria` además de ver montos, y
 * cada vez que se genera queda auditado (S16) con cuántos registros y el total, nunca con las cuentas.
 */
export class GenerarArchivoDeBanca {
  constructor(private readonly dependencias: DependenciasDePagos) {}

  /** @throws MontosSinPermiso, AccesoDenegado, RecursoNoEncontrado, PagoFueraDeAlcance, EntregaNoPosible si el pago no es una transferencia vigente. */
  ejecutar(
    operador: Operador,
    datos: { pagoId: string; vista: VistaDeMontos; verCuentas: boolean },
  ): Promise<ArchivoDeBancaDto> {
    exigirMontosParaPagar(datos.vista);
    if (!datos.verCuentas) throw new AccesoDenegado();
    const { unidadDeTrabajo, pagos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pago = await pagoParaModificar(pagos, datos.pagoId);
      if (pago.forma !== 'transferencia' || pago.estado !== 'vigente') {
        throw new EntregaNoPosible('Solo una transferencia vigente tiene archivo para la banca.');
      }
      await exigirAlcanceCompletoDelPago(this.dependencias.consultas, pago);
      const archivo = await this.armar(pago);
      await this.auditar(pago, archivo);
      return archivo;
    });
  }

  private auditar(pago: PagoDePlanilla, archivo: ArchivoDeBancaDto): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PAGOS,
      registroId: pago.id,
      accion: 'pagar',
      anterior: {
        archivoDeBanca: true,
        registros: archivo.registros,
        total: archivo.total,
        avisos: archivo.avisos.length,
      },
      motivo: 'Archivo para la banca en línea',
    });
  }

  private async armar(pago: PagoDePlanilla): Promise<ArchivoDeBancaDto> {
    const vigentes = pago.recibos.filter(({ vigente }) => vigente);
    const cuentas = await this.dependencias.consultas.cuentasDe(vigentes.map(({ trabajadorId }) => trabajadorId));
    const deHoy = vigentes.map((recibo) => cuentas.get(recibo.trabajadorId));
    const renglones = vigentes.map((recibo, i) => renglonDe(recibo, deHoy[i]));
    return {
      pagoId: pago.id,
      numeroDelPago: numeroConAnio(pago.numero, pago.anio, '/'),
      registros: renglones.length,
      total: deCentavos(pago.montoCentavos),
      renglones,
      avisos: avisosDeArchivoDeBanca(
        deHoy.filter((cuenta): cuenta is CuentaBancariaDelTrabajador => cuenta !== undefined),
        pago.fecha,
      ),
    };
  }
}

const SIN_CUENTA = { nombre: '', banco: null, tipoDeCuenta: null, numeroDeCuenta: null };

/** Un renglón con la cuenta completa; sin cuenta, vacío (la transferencia ya la exigió al pagar). */
function renglonDe(recibo: { montoCentavos: number }, cuenta: CuentaBancariaDelTrabajador | undefined): RenglonDeBanca {
  const { nombre, banco, tipoDeCuenta, numeroDeCuenta } = cuenta ?? SIN_CUENTA;
  return {
    nombre,
    banco: banco ?? '',
    tipoDeCuenta,
    numeroDeCuenta: numeroDeCuenta ?? '',
    monto: deCentavos(recibo.montoCentavos),
  };
}
