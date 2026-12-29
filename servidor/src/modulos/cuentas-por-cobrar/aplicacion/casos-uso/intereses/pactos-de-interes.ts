import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import {
  abrirDocumentoAdjunto,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { DocumentoRevisado } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FaltaLaTasaDeReferencia, PactoInvalido } from '../../../dominio/intereses/errores-de-intereses.js';
import { validarPacto, type PactoNuevo } from '../../../dominio/intereses/pacto.js';
import { exigirTasaPermitida } from '../../../dominio/intereses/tasa.js';
import {
  exigirEncendidos,
  RECURSO_DE_PACTOS,
  type DependenciasDeIntereses,
} from '../../apoyo/intereses/dependencias-de-intereses.js';
import type { PactoDto } from '../../dto/intereses.dto.js';
import { CasoDeUsoConFuncion, exento, requiere } from '../../guardia-de-funciones.js';

const sinArchivo = <T extends { archivoId: string }>({ archivoId: _archivo, ...pacto }: T) => pacto;

/** Los pactos de la empresa o de un cliente; los cerrados siguen, porque sus ventas conservan su tasa. */
export class ListarPactosDeInteres extends CasoDeUsoConFuncion<{ clienteId?: string | undefined }, PactoDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  protected correr(_operador: Operador, { clienteId }: { clienteId?: string | undefined }): Promise<PactoDto[]> {
    return this.dependencias.pactos.listar(clienteId);
  }
}

/**
 * Registra el pacto firmado de un cliente. No toca las ventas anteriores a su fecha; si ya tenía uno, ese se cierra
 * ese día y sus ventas conservan la tasa que tenían.
 */
export class RegistrarPactoDeInteres extends CasoDeUsoConFuncion<PactoNuevo, { id: string }> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  /**
   * @throws InteresesApagados, TasaBloqueada, FaltaElMotivoDeLaTasa, ClienteEsTrabajador o PactoInvalido.
   * @throws RecursoNoEncontrado si el cliente no existe en la cuenta.
   */
  protected async correr(operador: Operador, pacto: PactoNuevo): Promise<{ id: string }> {
    const { pactos, configuracion } = this.dependencias;
    await exigirEncendidos(this.dependencias);
    const referencia = await configuracion.referencia(operador);
    if (!referencia) throw new FaltaLaTasaDeReferencia('Falta la tasa de referencia del Banco de Guatemala.');
    const anterior = await this.validar(operador, pacto);
    exigirTasaPermitida(pacto.tasaAnual, referencia, pacto.motivoDeLaTasa);
    if (anterior) await this.cerrar(anterior.id, pacto.desde);
    const { entregoCopia: _copia, ...datos } = pacto;
    const id = await pactos.guardar({ ...datos, referencia, diasDeGracia: await configuracion.diasDeGracia(operador) });
    await this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_PACTOS, registroId: id, accion: 'crear', motivo: pacto.motivoDeLaTasa },
      anterior: datos,
    });
    return { id };
  }

  private async validar(operador: Operador, pacto: PactoNuevo) {
    const { pactos, reloj } = this.dependencias;
    const cliente = await pactos.cliente(pacto.clienteId);
    if (!cliente) throw new RecursoNoEncontrado('El cliente');
    if (!(await pactos.existeElArchivo(pacto.archivoId, RECURSO_DE_PACTOS))) {
      throw new PactoInvalido('Adjunte el pacto firmado.');
    }
    const anterior = (await pactos.listar(pacto.clienteId)).find((p) => p.hasta === null) ?? null;
    validarPacto(pacto, { cliente, anterior, hoy: await reloj.hoy(operador) });
    return anterior;
  }

  private async cerrar(id: string, hasta: string): Promise<void> {
    const antes = await this.dependencias.pactos.obtener(id);
    await this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_PACTOS, registroId: id, accion: 'inactivar' },
      anterior: antes && sinArchivo(antes),
    });
    await this.dependencias.pactos.cerrar(id, hasta);
  }
}

/** Termina un pacto desde hoy: las ventas ya hechas lo conservan y las nuevas no lo llevan. */
export class TerminarPactoDeInteres extends CasoDeUsoConFuncion<{ id: string; motivo: string }, void> {
  readonly requisito = exento('Terminar un pacto siempre se puede, aunque la cartera esté apagada');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o ya terminó. */
  protected async correr(operador: Operador, { id, motivo }: { id: string; motivo: string }): Promise<void> {
    const { pactos, reloj, auditoria } = this.dependencias;
    const pacto = await pactos.obtener(id);
    if (!pacto || pacto.hasta !== null) throw new RecursoNoEncontrado('El pacto en pie');
    const hoy = await reloj.hoy(operador);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_PACTOS, registroId: id, accion: 'inactivar', motivo },
      anterior: sinArchivo(pacto),
    });
    await pactos.cerrar(id, hoy > pacto.desde ? hoy : pacto.desde);
  }
}

type Archivo = { contenido: Buffer; nombre: string | null };

/** Sube el pacto firmado (PDF o foto) antes de registrarlo. */
export class SubirPactoFirmado extends CasoDeUsoConFuncion<Archivo, { archivoId: string }, DocumentoRevisado> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  /** La revisión del archivo es lenta: va fuera de la transacción. */
  protected override antesDeAbrir(operador: Operador, { contenido, nombre }: Archivo): Promise<DocumentoRevisado> {
    return this.dependencias.documentos.revisar(operador, contenido, nombre);
  }

  protected async correr(operador: Operador, _archivo: Archivo, revisado: DocumentoRevisado) {
    await exigirEncendidos(this.dependencias);
    const opciones = { recursoDueno: RECURSO_DE_PACTOS };
    const guardado = await this.dependencias.documentos.guardarRevisado(operador, revisado, opciones);
    return { archivoId: guardado.id };
  }
}

/** Abre el pacto firmado, solo por la ruta del módulo y con el permiso de ver. */
export class AbrirPactoFirmado extends CasoDeUsoConFuncion<string, DocumentoAdjuntoAbierto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, id: string): Promise<DocumentoAdjuntoAbierto> {
    const pacto = await this.dependencias.pactos.obtener(id);
    if (!pacto) throw new RecursoNoEncontrado('El pacto');
    return abrirDocumentoAdjunto(this.dependencias.documentos, {
      archivoId: pacto.archivoId,
      recurso: RECURSO_DE_PACTOS,
      nombre: `pacto-${anioConNumero(Number(pacto.desde.slice(0, 4)), 1)}`,
      descripcion: 'El pacto no tiene archivo.',
    });
  }
}
