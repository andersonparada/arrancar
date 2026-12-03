import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../guardia-de-funciones.js';
import type { FuncionesDeLaEmpresa } from '../puertos/puertos-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  funciones: FuncionesDeLaEmpresa;
}

/**
 * Responde la orden `cuentas-por-cobrar.admite_documentos_nuevos` (§24.6-B y C): si la cartera de la empresa está
 * encendida. Libro de ventas decide con eso si un documento nuevo va a la cartera, y Bancos si ofrece sus conceptos
 * reservados. Solo lee, y sin fila responde que no (falla cerrado).
 */
export class ResponderAdmiteDocumentosNuevos extends CasoDeUsoConFuncion<Record<string, never>, { admite: boolean }> {
  readonly requisito = exento('Solo lee si la cartera está encendida; no escribe nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador): Promise<{ admite: boolean }> {
    const funciones = await this.dependencias.funciones.leer();
    return { admite: funciones?.cartera ?? false };
  }
}
