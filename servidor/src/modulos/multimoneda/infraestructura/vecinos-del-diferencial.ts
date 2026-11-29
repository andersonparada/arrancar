import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type {
  OperacionConTipoPorRevisar,
  PartidaEnMonedaExtranjera,
} from '../../core/contratos/multimoneda.contratos.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import { tiposDeCambio } from '../../core/monedas/contexto.js';
import type {
  MetodoDeLaEmpresa,
  PreguntasALosModulos,
  RangoDeFechas,
  RegimenEnLaFecha,
  TipoDelDia,
  TiposDelDia,
} from '../aplicacion/puertos/puertos-del-diferencial.js';
import type { NombreDelMetodo } from '../dominio/metodos/metodo-de-diferencial.js';
import type { RegimenDeLaEmpresa } from '../dominio/sugerencia-fiscal.js';

/** Pregunta a todos los módulos activos (`preguntarATodos`) y junta lo que responden; Multimoneda no importa a nadie. */
export class PreguntasEnMediador implements PreguntasALosModulos {
  async partidas(operador: Operador, rango: RangoDeFechas): Promise<PartidaEnMonedaExtranjera[]> {
    const respuestas = await mediador.preguntarATodos(operador, 'multimoneda.partidas_en_moneda_extranjera', rango);
    return respuestas.flatMap(({ respuesta }) => respuesta.partidas);
  }

  async operaciones(operador: Operador, rango: RangoDeFechas): Promise<OperacionConTipoPorRevisar[]> {
    const respuestas = await mediador.preguntarATodos(operador, 'multimoneda.operaciones_con_tipo_por_revisar', rango);
    return respuestas.flatMap(({ respuesta }) => respuesta.operaciones);
  }
}

/** Los tipos de la instalación (`tiposDeCambio` del núcleo); un día sin tipo utilizable da `null`. */
export class TiposDelDiaEnElNucleo implements TiposDelDia {
  async vigente(moneda: string, fecha: string): Promise<TipoDelDia | null> {
    const consulta = await tiposDeCambio.consultar(moneda, fecha);
    if (!consulta.utilizable || !consulta.referencia || !consulta.fechaDelTipo) return null;
    return { tipo: TipoDeCambio.crear(consulta.referencia), fechaDelTipo: consulta.fechaDelTipo };
  }
}

/** El régimen que da el Libro de compras (orden `libro-de-compras.regimen_en_la_fecha`); sin el libro activo, `null`. */
export class RegimenEnMediador implements RegimenEnLaFecha {
  async en(operador: Operador, fecha: string): Promise<RegimenDeLaEmpresa | null> {
    try {
      return await mediador.enviar(operador, 'libro-de-compras.regimen_en_la_fecha', { fecha });
    } catch (error) {
      if (error instanceof ModuloNoDisponible) return null;
      throw error;
    }
  }
}

/** El método configurado para la empresa (empresa, instalación, predeterminado). */
export class MetodoEnConfiguracion implements MetodoDeLaEmpresa {
  de({ cuentaId, empresaId }: Operador): Promise<NombreDelMetodo> {
    return configuracion.lector.obtener<NombreDelMetodo>('multimoneda.diferencial.metodo', { cuentaId, empresaId });
  }
}
