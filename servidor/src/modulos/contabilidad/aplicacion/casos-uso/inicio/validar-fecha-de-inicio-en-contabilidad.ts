import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { FechaDeInicioConContabilidadEmpezada } from '../../../dominio/errores-de-inicio.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';
import { inicioDesfasadoDeLaCarga } from '../apertura/inicio-segun-la-carga.js';
import { textoDeFechaRechazada } from './textos-de-fecha-de-inicio.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  inicios: RepositorioInicios;
}

/** Lo que trae el aviso `empresas.fecha_de_inicio_por_cambiar`. */
export interface AvisoDeFechaDeInicio {
  empresaId: string;
  /** La fecha nueva, `AAAA-MM-DD`. */
  fechaDeInicio: string;
}

/**
 * Responde al aviso `empresas.fecha_de_inicio_por_cambiar`, dentro de la transacción de Empresas. Acepta si la
 * contabilidad no se ha iniciado, si la fecha nueva concuerda con ella (también con partidas: es la salida para volver a
 * la de antes) o si es «desde la carga» sin partidas (después se mueve el inicio contable). En los demás casos rechaza.
 */
export class ValidarFechaDeInicioEnContabilidad {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws FechaDeInicioConContabilidadEmpezada con la salida. */
  ejecutar(operador: Operador, aviso: AvisoDeFechaDeInicio): Promise<void> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar({ ...operador, empresaId: aviso.empresaId }, async () => {
      const inicio = await inicios.obtener('exclusivo');
      if (!inicio || !inicioDesfasadoDeLaCarga(inicio, aviso.fechaDeInicio)) return;
      const { fecha, caso } = inicio.instantanea();
      const conPartidas = await inicios.hayPartidasContabilizadas();
      if (caso === 'desde_la_carga' && !conPartidas) return;
      const cambio = { nueva: aviso.fechaDeInicio, inicioContable: fecha, caso, conPartidas };
      throw new FechaDeInicioConContabilidadEmpezada(textoDeFechaRechazada(cambio), {
        inicioContable: fecha,
        caso,
        fechaDeInicio: aviso.fechaDeInicio,
        conPartidas,
      });
    });
  }
}
