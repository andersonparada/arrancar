import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CorteDeTarjeta } from '../../../dominio/corte-de-tarjeta.js';
import { CorteRepetidoEnElMes } from '../../../dominio/errores-de-cortes.js';
import type { CorteDeTarjetaDto, SolicitudDeCorte } from '../../dto/corte-de-tarjeta.dto.js';
import { datosDeLaSolicitud, exigirTarjeta, type DependenciasDeCortes } from './dependencias-de-cortes.js';

interface RegistroDeCorte {
  cuentaBancariaId: string;
  corte: SolicitudDeCorte;
}

/** Registra el estado de cuenta del emisor al cortar. No exige conciliar: sirve para el aviso de pago. */
export class RegistrarCorte {
  constructor(private readonly dependencias: DependenciasDeCortes) {}

  /**
   * @throws CuentaNoEsTarjeta si la cuenta no es una tarjeta de crédito.
   * @throws CorteInvalido si alguna fecha o monto no es válido.
   * @throws CorteRepetidoEnElMes si la tarjeta ya tiene un corte en ese mes.
   */
  ejecutar(operador: Operador, { cuentaBancariaId, corte }: RegistroDeCorte): Promise<CorteDeTarjetaDto> {
    const { unidadDeTrabajo, cortes, consultasMovimientos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirTarjeta(consultasMovimientos, cuentaBancariaId);
      const nuevo = CorteDeTarjeta.crear(
        Identificador.desde<'Empresa'>(operador.empresaId),
        cuentaBancariaId,
        datosDeLaSolicitud(corte),
      );
      if (await cortes.hayDelMes(cuentaBancariaId, nuevo.periodo)) throw new CorteRepetidoEnElMes();
      await cortes.agregar(nuevo);
      return cortes.obtener(nuevo.id.valor);
    });
  }
}
