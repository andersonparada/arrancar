import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DevolucionYaAnulada } from '../../../dominio/errores-de-saldos.js';
import type { DependenciasDeDevolver } from '../../apoyo/devoluciones/dependencias-de-devoluciones.js';
import { constanciaDto, type ConstanciaDeDevolucionDto } from '../../dto/constancia-de-devolucion.dto.js';
import { devolucionDto, type DevolucionDto } from '../../dto/devolucion.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { PapelesDeDevoluciones } from '../../puertos/puertos-de-devoluciones.js';

export type DependenciasDePapeles = Pick<DependenciasDeDevolver, 'guardia' | 'lecturas'> & {
  devoluciones: Pick<DependenciasDeDevolver['devoluciones'], 'bloquear'>;
  papeles: PapelesDeDevoluciones;
  auditoria: Auditoria;
};

/** La constancia para firmar; la primera vez es el original y las siguientes, reimpresión. */
export class EmitirConstanciaDeDevolucion extends CasoDeUsoConFuncion<string, ConstanciaDeDevolucionDto> {
  readonly requisito = exento('Imprime una devolución ya hecha; no mueve dinero');

  constructor(private readonly dependencias: DependenciasDePapeles) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, id: string): Promise<ConstanciaDeDevolucionDto> {
    const { lecturas, papeles } = this.dependencias;
    const devolucion = await lecturas.buscar(id);
    if (!devolucion) throw new RecursoNoEncontrado('La devolución');
    const { autorizacionId } = devolucion;
    const autorizadoPor = autorizacionId ? await papeles.autorizadoPor(autorizacionId) : null;
    const reimpresion = await papeles.emitirConstancia(id);
    return constanciaDto(devolucion, { autorizadoPor, reimpresion });
  }
}

/** Marca (o desmarca) que la hoja firmada quedó archivada. No bloquea nada: el reporte lista las que faltan. */
export class ArchivarHojaFirmada extends CasoDeUsoConFuncion<{ id: string; archivada: boolean }, DevolucionDto> {
  readonly requisito = exento('Solo anota dónde quedó un papel');

  constructor(private readonly dependencias: DependenciasDePapeles) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, { id, archivada }: { id: string; archivada: boolean }) {
    const { devoluciones, lecturas, papeles } = this.dependencias;
    const bloqueada = await devoluciones.bloquear(id);
    if (!bloqueada) throw new RecursoNoEncontrado('La devolución');
    if (archivada && bloqueada.estado !== 'vigente') throw new DevolucionYaAnulada();
    const antes = devolucionDto((await lecturas.buscar(id))!);
    if (archivada === (antes.hojaArchivadaEn !== null)) return antes;
    if (!archivada) await this.dejarRastro(antes);
    await papeles.marcarHoja(id, archivada ? operador.usuarioId : null);
    return devolucionDto((await lecturas.buscar(id))!);
  }

  private dejarRastro(antes: DevolucionDto): Promise<void> {
    const entrada = { recurso: 'cuentas-por-cobrar.devoluciones', registroId: antes.id, anterior: antes };
    return this.dependencias.auditoria.registrar({ ...entrada, accion: 'quitar' });
  }
}
