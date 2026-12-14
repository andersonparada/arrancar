import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MonedaDeCuentaConMovimientos, MonedaDeCuentaConSolicitudesPendientes } from '../../errores-de-moneda.js';
import { datosDeCuentaBancaria } from '../../datos-de-cuenta-bancaria.js';
import type { CuentaBancariaDto, SolicitudDeCuentaBancaria } from '../../dto/cuenta-bancaria.dto.js';
import {
  cuentaBancariaExistente,
  exigirMonedaDisponible,
  type DependenciasDeCuentasBancarias,
} from './dependencias-de-cuentas-bancarias.js';
import { exigirCambioDeTarjetaPermitido, exigirPrincipalValida } from './reglas-de-tarjeta.js';

interface CambioDeCuentaBancaria {
  cuentaBancariaId: string;
  solicitud: SolicitudDeCuentaBancaria;
}

export class ActualizarCuentaBancaria {
  constructor(private readonly dependencias: DependenciasDeCuentasBancarias) {}

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws TipoDeCuentaConMovimientos si cambia desde o hacia tarjeta una cuenta con movimientos.
   * @throws TarjetaSinCheques si la cuenta con chequeras pasa a tarjeta.
   * @throws TarjetaInvalida si una principal de otras deja de ser tarjeta o cambia de banco.
   * @throws MonedaDeCuentaConMovimientos si cambia la moneda de una cuenta con movimientos (aunque estén anulados).
   * @throws MonedaDeCuentaConSolicitudesPendientes si la cuenta tiene solicitudes de aprobación pendientes.
   * @throws MonedaNoDisponible si la moneda nueva es extranjera y Multimoneda no la ofrece.
   */
  ejecutar(operador: Operador, { cuentaBancariaId, solicitud }: CambioDeCuentaBancaria): Promise<CuentaBancariaDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cuentaBancaria = await cuentaBancariaExistente(repositorio, cuentaBancariaId);
      await consultas.exigirReferencias(solicitud);
      const anterior = await consultas.obtener(cuentaBancariaId);
      cuentaBancaria.cambiarDatos(datosDeCuentaBancaria(solicitud));
      await exigirCambioDeTarjetaPermitido(this.dependencias, {
        cuentaBancariaId,
        antes: anterior,
        despues: solicitud,
      });
      await exigirPrincipalValida(this.dependencias, cuentaBancaria);
      await this.revisarLaMoneda(operador, { cuentaBancariaId, anterior, solicitud });
      await repositorio.guardar(cuentaBancaria);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'bancos.cuentas-bancarias',
        registroId: cuentaBancariaId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(cuentaBancariaId);
    });
  }

  /**
   * Cambiar la moneda solo es posible sin movimientos y a una moneda ofrecida; queda en la auditoría como `corregir`, con
   * la cuenta como estaba (§7.2 punto 1). Sin moneda en la solicitud se conserva la que tiene.
   */
  private async revisarLaMoneda(
    operador: Operador,
    { cuentaBancariaId, anterior, solicitud }: CambioDeCuentaBancaria & { anterior: CuentaBancariaDto },
  ): Promise<void> {
    const { moneda } = solicitud;
    if (moneda === undefined || moneda === anterior.moneda) return;
    const { consultas, auditoria } = this.dependencias;
    const uso = await consultas.usoDe(cuentaBancariaId);
    if (uso.movimientos) throw new MonedaDeCuentaConMovimientos();
    if (uso.solicitudesPendientes) throw new MonedaDeCuentaConSolicitudesPendientes();
    await exigirMonedaDisponible(this.dependencias, operador, moneda);
    await auditoria.registrar({
      recurso: 'bancos.cuentas-bancarias',
      registroId: cuentaBancariaId,
      accion: 'corregir',
      anterior,
    });
  }
}
