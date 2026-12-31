import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DteEmitido } from '../../../dominio/bandeja/dte-emitido.js';
import { DteNoEstaDescartado, DteSustituido } from '../../../dominio/bandeja/errores-de-bandeja.js';
import type { DteEmitidoDto } from '../../dto/dte-emitido.dto.js';
import type { AutorizacionesRegistradasFuera, RepositorioDeDteEmitidos } from '../../puertos/puertos-de-la-bandeja.js';
import { dtoDeDteEmitido } from './dto-de-dte-emitido.js';

const RECURSO = 'libro-de-ventas.dte-emitidos';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  filas: RepositorioDeDteEmitidos;
  autorizaciones: AutorizacionesRegistradasFuera;
  auditoria: Auditoria;
}

async function filaBloqueada(filas: RepositorioDeDteEmitidos, id: string): Promise<DteEmitido> {
  const fila = await filas.bloquear(Identificador.desde<'DteEmitido'>(id));
  if (!fila) throw new RecursoNoEncontrado('El DTE emitido');
  return fila;
}

export interface PeticionDeDescarte {
  ids: readonly string[];
  motivo: string;
}

/**
 * Aparta filas de la bandeja sin registrarlas (no son ventas de la empresa, ya se registraron por otro lado...). Solo
 * las pendientes o bloqueadas; cada una queda auditada (`descartar`, con su motivo y cómo estaba) en la misma
 * transacción. Todas las filas se descartan o ninguna.
 */
export class DescartarDteEmitidos {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si una fila no existe.
   * @throws MotivoDeDescarteInvalido si el motivo está vacío o pasa de 300 caracteres.
   * @throws TransicionDeDteInvalida si una fila ya está registrada o descartada.
   */
  ejecutar(operador: Operador, peticion: PeticionDeDescarte): Promise<DteEmitidoDto[]> {
    const { unidadDeTrabajo, filas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descartadas: DteEmitidoDto[] = [];
      for (const id of new Set(peticion.ids)) {
        const fila = await filaBloqueada(filas, id);
        const anterior = dtoDeDteEmitido(fila);
        fila.descartar({ motivo: peticion.motivo, por: operador.usuarioId, en: new Date() });
        await filas.guardar(fila);
        await auditoria.registrar({
          recurso: RECURSO,
          registroId: id,
          accion: 'descartar',
          anterior,
          motivo: peticion.motivo,
        });
        descartadas.push(dtoDeDteEmitido(fila));
      }
      return descartadas;
    });
  }
}

/**
 * Devuelve una fila descartada a `pendiente` (o a `bloqueado` si su DTE sigue registrado en otra empresa de la cuenta o
 * es una compra) y lo deja auditado (`reactivar`, con cómo estaba).
 */
export class RestaurarDteEmitido {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado, DteNoEstaDescartado o DteSustituido. */
  ejecutar(operador: Operador, id: string): Promise<DteEmitidoDto> {
    const { unidadDeTrabajo, filas, autorizaciones, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fila = await filaBloqueada(filas, id);
      if (fila.estado !== 'descartado') throw new DteNoEstaDescartado();
      if (fila.fueSustituida) throw new DteSustituido();
      const anterior = dtoDeDteEmitido(fila);
      fila.devolverAPendiente();
      if (fila.esUnaCompra) fila.bloquear('factura_especial_de_compra');
      else if (await autorizaciones.estaRegistrada(fila.instantanea().autorizacionFel)) {
        fila.bloquear('registrado_en_otra_empresa');
      }
      await filas.guardar(fila);
      await auditoria.registrar({ recurso: RECURSO, registroId: id, accion: 'reactivar', anterior });
      return dtoDeDteEmitido(fila);
    });
  }
}
