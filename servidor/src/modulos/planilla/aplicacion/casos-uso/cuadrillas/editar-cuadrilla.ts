import { CuadrillaInvalida } from '../../../dominio/cuadrillas/errores-de-cuadrilla.js';
import type { Cuadrilla } from '../../../dominio/cuadrillas/cuadrilla.js';
import type { PropiedadesDeCuadrilla } from '../../../dominio/cuadrillas/datos-de-cuadrilla.js';
import type { RespuestaDeEdicionDeCuadrilla, SolicitudDeCuadrilla, VistaDeCuadrilla } from '../../dto/cuadrilla.dto.js';
import { proyectarMontosDeCuadrilla, tarifasSegunElPermiso } from '../../proyector-de-cuadrillas.js';
import {
  cuadrillaExistente,
  RECURSO_DE_CUADRILLAS,
  type DependenciasDeCuadrillas,
  type Operador,
} from './dependencias-de-cuadrillas.js';

interface CambioDeCuadrilla {
  cuadrillaId: string;
  solicitud: SolicitudDeCuadrilla;
  vista: VistaDeCuadrilla;
}

/** `"100"` y `"100.00"` son lo mismo: sin ceros de más para comparar textos. */
const sinCeros = (texto: string | null) => texto?.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') ?? null;

const cambiaronLasTarifas = (antes: PropiedadesDeCuadrilla, ahora: PropiedadesDeCuadrilla) =>
  sinCeros(antes.tarifaDiaria) !== sinCeros(ahora.tarifaDiaria) ||
  sinCeros(antes.tarifaPorUnidad) !== sinCeros(ahora.tarifaPorUnidad);

export class EditarCuadrilla {
  constructor(private readonly dependencias: DependenciasDeCuadrillas) {}

  /**
   * Cambia la cuadrilla sin mover las jornadas ya anotadas; la vigencia nueva las debe cubrir. Cambiar lo pactado con
   * el contratista cuando ya hay jornadas pide `tarifaDesde`: desde ese día reciben la tarifa nueva. Las dos revisiones
   * alcanzan solo a las jornadas que el usuario ve.
   * @throws RecursoNoEncontrado, MontosSinPermiso, CuadrillaInvalida o FechaFueraDeLaCuadrilla.
   */
  ejecutar(operador: Operador, cambio: CambioDeCuadrilla): Promise<RespuestaDeEdicionDeCuadrilla> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    const { cuadrillaId, vista } = cambio;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cuadrilla = await cuadrillaExistente(repositorio, cuadrillaId);
      const antes = await consultas.obtener(cuadrillaId);
      const previos = cuadrilla.instantanea();
      await this.aplicar(operador, { cuadrilla, cambio });
      const tarifaDesde = cambio.solicitud.tarifaDesde ?? null;
      const jornadasConTarifaNueva = await this.llevarTarifas(cuadrilla, { previos, tarifaDesde });
      await repositorio.guardar(cuadrilla);
      await auditoria.registrar({
        recurso: RECURSO_DE_CUADRILLAS,
        registroId: cuadrillaId,
        accion: 'corregir',
        anterior: { ...antes, tarifaDesde, jornadasConTarifaNueva },
      });
      const despues = await consultas.obtener(cuadrillaId);
      return { cuadrilla: proyectarMontosDeCuadrilla(despues, vista), jornadasConTarifaNueva };
    });
  }

  private async aplicar(
    operador: Operador,
    { cuadrilla, cambio }: { cuadrilla: Cuadrilla; cambio: CambioDeCuadrilla },
  ): Promise<void> {
    const { politicas, preparador, consultas } = this.dependencias;
    const previos = cuadrilla.instantanea();
    const { tarifaDesde: _tarifaDesde, ...datos } = tarifasSegunElPermiso(cambio.solicitud, cambio.vista, previos);
    cuadrilla.cambiarDatos(datos, { encargadoObligatorio: await politicas.encargadoObligatorio(operador) });
    await preparador.revisar({ operador, datos: cuadrilla.instantanea(), previos });
    cuadrilla.exigirQueCubra(await consultas.resumenDeJornadas(cuadrilla.id.valor));
  }

  private async llevarTarifas(
    cuadrilla: Cuadrilla,
    { previos, tarifaDesde }: { previos: PropiedadesDeCuadrilla; tarifaDesde: string | null },
  ): Promise<number> {
    const nuevos = cuadrilla.instantanea();
    if (!cambiaronLasTarifas(previos, nuevos)) return 0;
    const { consultas, jornadas } = this.dependencias;
    if ((await consultas.resumenDeJornadas(cuadrilla.id.valor)).total === 0) return 0;
    if (tarifaDesde === null) {
      throw new CuadrillaInvalida('Ya hay jornadas: diga desde qué fecha rige la tarifa nueva.', 'tarifaDesde');
    }
    const afectadas = await jornadas.vigentesDesde(cuadrilla.id.valor, tarifaDesde);
    for (const jornada of afectadas) {
      jornada.cambiarTarifas({ tarifaDiaria: nuevos.tarifaDiaria, tarifaPorUnidad: nuevos.tarifaPorUnidad });
      await jornadas.guardar(jornada);
    }
    return afectadas.length;
  }
}
