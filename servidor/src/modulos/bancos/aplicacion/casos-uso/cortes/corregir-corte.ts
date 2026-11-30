import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CorteConConciliacion, CorteRepetidoEnElMes } from '../../../dominio/errores-de-cortes.js';
import type { CorteDeTarjetaDto, SolicitudDeCorte } from '../../dto/corte-de-tarjeta.dto.js';
import { corteBloqueado, datosDeLaSolicitud, type DependenciasDeCortes } from './dependencias-de-cortes.js';

interface CorreccionDeCorte {
  corteId: string;
  corte: SolicitudDeCorte;
}

/** Corrige lo transcrito de un corte; con conciliación, la fecha y el saldo quedan fijos. */
export class CorregirCorte {
  constructor(private readonly dependencias: DependenciasDeCortes) {}

  /**
   * @throws CorteInvalido si alguna fecha o monto no es válido.
   * @throws CorteConConciliacion si ya tiene conciliación y se cambia su fecha o su saldo.
   * @throws CorteRepetidoEnElMes si la nueva fecha cae en un mes que ya tiene otro corte.
   */
  ejecutar(operador: Operador, { corteId, corte }: CorreccionDeCorte): Promise<CorteDeTarjetaDto> {
    const { unidadDeTrabajo, cortes, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const entidad = await corteBloqueado(cortes, corteId);
      const datos = datosDeLaSolicitud(corte);
      const { cuentaBancariaId } = entidad.instantanea();
      if (entidad.cambiaLoConciliable(datos) && (await cortes.conciliacionDe(corteId)))
        throw new CorteConConciliacion();
      const anterior = await cortes.obtener(corteId);
      entidad.corregir(datos);
      if (await cortes.hayDelMes(cuentaBancariaId, entidad.periodo, corteId)) throw new CorteRepetidoEnElMes();
      await cortes.guardar(entidad);
      await auditoria.registrar({
        recurso: 'bancos.cortes-de-tarjeta',
        registroId: corteId,
        accion: 'corregir',
        anterior,
      });
      return cortes.obtener(corteId);
    });
  }
}
