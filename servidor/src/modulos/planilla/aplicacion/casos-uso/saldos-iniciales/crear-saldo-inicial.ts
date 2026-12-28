import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { SaldoInicialRepetido, SinRelacionAnteriorAlCorte } from '../../../dominio/errores-de-saldo-inicial.js';
import {
  exigirPendientesConfirmados,
  separarConfirmaciones,
} from '../../../dominio/confirmacion-de-pendientes-en-cero.js';
import { fechaDeCorteDe, SaldoInicial } from '../../../dominio/saldo-inicial.js';
import { exigirDiasSuspendidosPosibles } from '../../../dominio/dias-suspendidos-del-saldo.js';
import type { SaldoInicialDto, SolicitudDeSaldoInicial } from '../../dto/saldo-inicial.dto.js';
import { exigirCargaAbierta, type DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';

export class CrearSaldoInicial {
  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {}

  /**
   * Carga el saldo de la relación de la persona que ya existía al día del corte (el día anterior al inicio de la empresa).
   * @throws SaldoInicialSinFechaDeInicio o CargaInicialCerrada si la carga no está abierta.
   * @throws RecursoNoEncontrado si la persona no existe o el operador no la ve.
   * @throws SinRelacionAnteriorAlCorte si la persona no tenía relación laboral al corte.
   * @throws SaldoInicialRepetido si la relación ya tiene su saldo.
   * @throws SaldoInicialInvalido si algún monto es negativo.
   * @throws PendienteEnCeroSinConfirmar si un pendiente del período anterior es Q0 y no se confirmó.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeSaldoInicial): Promise<SaldoInicialDto> {
    const { unidadDeTrabajo, repositorio, consultas, cargaInicial } = this.dependencias;
    const { trabajadorId, ...resto } = solicitud;
    const { datos, confirmaciones } = separarConfirmaciones(resto);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPendientesConfirmados(datos, confirmaciones);
      const fechaDeCorte = fechaDeCorteDe(await exigirCargaAbierta(cargaInicial, operador));
      const relacion = await consultas.relacionAnteriorAlCorte(trabajadorId, fechaDeCorte);
      if (!relacion) throw new SinRelacionAnteriorAlCorte(fechaDeCorte);
      if (await repositorio.existeDeLaRelacion(relacion.relacionId)) throw new SaldoInicialRepetido();
      const { antiguedadDesde, ...ubicacion } = relacion;
      exigirDiasSuspendidosPosibles(datos, { antiguedadDesde, fechaDeCorte });
      const saldo = SaldoInicial.crear(
        { ...ubicacion, trabajadorId, empresaId: Identificador.desde(operador.empresaId), fechaDeCorte },
        datos,
      );
      await repositorio.agregar(saldo);
      return consultas.obtener(saldo.id.valor);
    });
  }
}
