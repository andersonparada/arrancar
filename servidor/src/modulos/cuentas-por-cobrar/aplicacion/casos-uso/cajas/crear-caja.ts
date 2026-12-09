import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Caja } from '../../../dominio/caja.js';
import { datosDeCaja, dtoDeCaja } from '../../datos-de-caja.js';
import type { CajaDto, SolicitudDeCaja } from '../../dto/caja.dto.js';
import { auditarAsignacionDelCreador } from '../../apoyo/cajas/auditar-asignaciones-al-guardar.js';
import type { DependenciasDeCajas } from '../../apoyo/cajas/dependencias-de-cajas.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class CrearCaja extends CasoDeUsoConFuncion<SolicitudDeCaja, CajaDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada; crear una caja no enciende la función',
  );

  constructor(private readonly dependencias: DependenciasDeCajas) {
    super(dependencias.guardia);
  }

  /**
   * Quien la crea queda con acceso a ella (lo hace un disparador de la base de datos) y esa asignación queda en la
   * auditoría. Al importar desde Excel no se asigna a quien importa.
   * @throws CajaInvalida si el nombre no cumple las reglas del dominio.
   * @throws RecursoDuplicado si el nombre ya existe en la empresa.
   * @throws RecursoNoEncontrado si la localidad o la bodega no existen.
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeCaja): Promise<CajaDto> {
    const { repositorio, consultas } = this.dependencias;
    const caja = Caja.crear(Identificador.desde(operador.empresaId), datosDeCaja(solicitud));
    await consultas.exigirReferencias(solicitud);
    await repositorio.agregar(caja);
    if (operador.sinAsignarAlCrear) return dtoDeCaja(caja);
    await auditarAsignacionDelCreador(this.dependencias, { operador, caja });
    return consultas.obtener(caja.id.valor);
  }
}
