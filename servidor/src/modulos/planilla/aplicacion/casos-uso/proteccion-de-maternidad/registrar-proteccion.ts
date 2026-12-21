import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  ProteccionSinRelacion,
  ProteccionVigenteYaRegistrada,
} from '../../../dominio/errores-de-proteccion-de-maternidad.js';
import { ProteccionDeMaternidad } from '../../../dominio/proteccion-de-maternidad.js';
import type { DatosDeProteccion } from '../../../dominio/reglas-de-proteccion-de-maternidad.js';
import type { ProteccionDeMaternidadDto } from '../../dto/proteccion-de-maternidad.dto.js';
import { trabajadorExistente } from '../trabajadores/dependencias-de-trabajadores.js';
import {
  conFinDeLactanciaPropuesto,
  lactanciaDeHoy,
  proteccionADto,
  RECURSO_DE_PROTECCION,
  type DependenciasDeProteccion,
} from './dependencias-de-proteccion.js';

export class RegistrarProteccion {
  constructor(private readonly dependencias: DependenciasDeProteccion) {}

  /**
   * Registra el aviso de embarazo o lactancia de la relación vigente de la persona. Si trae el parto real y no el fin de la
   * lactancia, lo propone. Queda en la auditoría permanente con el registro como quedó.
   * @throws ProteccionSinRelacion si la persona no tiene relación vigente.
   * @throws ProteccionVigenteYaRegistrada si la relación vigente ya tiene una protección vigente. Los registros de una
   *   relación anterior no bloquean (reingreso) ni se cierran: quedan como historia.
   * @throws ProteccionDeMaternidadInvalida si las fechas no valen.
   */
  ejecutar(
    operador: Operador,
    entrada: { trabajadorId: string; datos: DatosDeProteccion },
  ): Promise<ProteccionDeMaternidadDto> {
    const { unidadDeTrabajo, trabajadores, protecciones, auditoria } = this.dependencias;
    const { trabajadorId } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await trabajadorExistente(trabajadores, trabajadorId);
      const proteccion = await this.crear(operador, entrada);
      await protecciones.agregar(proteccion);
      const dto = proteccionADto(proteccion);
      await auditoria.registrar({ recurso: RECURSO_DE_PROTECCION, registroId: dto.id, accion: 'crear', anterior: dto });
      return dto;
    });
  }

  /** @throws ProteccionSinRelacion, ProteccionVigenteYaRegistrada, ProteccionDeMaternidadInvalida */
  private async crear(
    operador: Operador,
    { trabajadorId, datos }: { trabajadorId: string; datos: DatosDeProteccion },
  ): Promise<ProteccionDeMaternidad> {
    const { relaciones, protecciones, reloj } = this.dependencias;
    const relacion = await relaciones.vigenteDe(trabajadorId);
    if (!relacion) throw new ProteccionSinRelacion();
    const hoy = await reloj.hoy(operador);
    const existentes = await protecciones.deLaPersona(trabajadorId);
    const vigenteYa = existentes.some(
      (existente) => existente.esDeLaRelacion(relacion.id.valor) && existente.estaProtegidaEn(hoy),
    );
    if (vigenteYa) throw new ProteccionVigenteYaRegistrada();
    const { localidadId, grupoDePagoId, fechaDeInicio, fechaDeFin, empresaId } = relacion.instantanea();
    const ubicacion = { empresaId, trabajadorId, relacionId: relacion.id.valor, localidadId, grupoDePagoId };
    return ProteccionDeMaternidad.crear(
      ubicacion,
      await conFinDeLactanciaPropuesto(this.dependencias, operador, datos),
      { hoy, relacion: { fechaDeInicio, fechaDeFin }, lactancia: await lactanciaDeHoy(this.dependencias, operador) },
    );
  }
}
