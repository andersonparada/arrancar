import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { DteEmitido } from '../../../dominio/bandeja/dte-emitido.js';
import { esNota, FAMILIA_DEL_TIPO_DTE } from '../../../dominio/tipos-de-documento.js';
import type { ResultadoDeRegistroDeDte, ResultadosDeRegistroDeDteDto } from '../../dto/dte-emitido.dto.js';
import type { RespuestaSobreLasVentas } from '../../dto/solicitud-de-documento.js';
import type { ClientesNuevosPorNit, RepositorioDeDteEmitidos } from '../../puertos/puertos-de-la-bandeja.js';
import type { ApartarCupo, ConfirmadorDeFila } from './confirmador-de-fila.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  filas: RepositorioDeDteEmitidos;
  confirmador: ConfirmadorDeFila;
  /** Convierte lo que la base rechazó (un valor repetido...) en un error esperado; `null` si no sabe. */
  interpretarError: (error: unknown) => ErrorEsperado | null;
}

export interface PeticionDeRegistroDeDte {
  ids: readonly string[];
  clientesNuevos: ClientesNuevosPorNit;
  /** El usuario tiene `clientes.crear`. */
  puedeCrearClientes: boolean;
  /** Lo contestado por fila sobre las ventas ya anotadas sin factura. */
  respuestas?: readonly (RespuestaSobreLasVentas & { id: string })[];
  /** El límite de registros sin guardar, fila por fila. */
  apartarCupo?: ApartarCupo;
}

const esNotaDelDte = (dte: DteEmitido): boolean => esNota(FAMILIA_DEL_TIPO_DTE[dte.instantanea().tipoDte]);

/** Las facturas antes que sus notas del mismo día; lo demás conserva el orden de la fecha de emisión. */
function enOrdenDeRegistro(filas: readonly DteEmitido[]): DteEmitido[] {
  return [...filas].sort(
    (a, b) =>
      a.instantanea().fechaEmision.localeCompare(b.instantanea().fechaEmision) ||
      Number(esNotaDelDte(a)) - Number(esNotaDelDte(b)),
  );
}

function resultadoDeError(id: string, error: ErrorEsperado): ResultadoDeRegistroDeDte {
  return { id, error: { codigo: error.codigo, mensaje: error.message, detalles: error.detalles } };
}

/**
 * Registra hasta 100 filas de la bandeja, **fila por fila** y cada una en su propia transacción, con el mismo
 * `RegistrarDocumentoDeVenta` del formulario: una fila con error no frena a las demás. Las procesa por fecha de emisión
 * (las facturas antes que sus notas). Cada fila responde su documento y avisos, o su error.
 */
export class RegistrarDteEmitidos {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, peticion: PeticionDeRegistroDeDte): Promise<ResultadosDeRegistroDeDteDto> {
    const { unidadDeTrabajo, filas } = this.dependencias;
    const ids = [...new Set(peticion.ids)];
    const encontradas = await unidadDeTrabajo.ejecutar(operador, () => filas.buscarVarias(ids));
    const resultados: ResultadoDeRegistroDeDte[] = [];
    for (const fila of enOrdenDeRegistro(encontradas)) {
      resultados.push(await this.registrarUna(operador, fila.instantanea().id.valor, peticion));
    }
    const hallados = new Set(encontradas.map((fila) => fila.instantanea().id.valor));
    const faltantes = ids
      .filter((id) => !hallados.has(id))
      .map((id) => resultadoDeError(id, new RecursoNoEncontrado('El DTE emitido')));
    return { resultados: [...resultados, ...faltantes] };
  }

  private async registrarUna(operador: Operador, id: string, peticion: PeticionDeRegistroDeDte) {
    const { clientesNuevos, puedeCrearClientes, respuestas = [], apartarCupo } = peticion;
    const { id: _id, ...respuesta } = respuestas.find((una) => una.id === id) ?? { id };
    try {
      const { documentoId, avisos } = await this.dependencias.confirmador.confirmar(operador, id, {
        clientesNuevos,
        puedeCrearClientes,
        respuesta,
        ...(apartarCupo && { apartarCupo }),
      });
      return { id, documentoId, avisos };
    } catch (error) {
      const esperado = error instanceof ErrorEsperado ? error : this.dependencias.interpretarError(error);
      if (!esperado) throw error;
      return resultadoDeError(id, esperado);
    }
  }
}
