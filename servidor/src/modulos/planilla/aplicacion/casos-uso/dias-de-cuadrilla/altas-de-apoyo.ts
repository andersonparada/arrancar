import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosQueFaltanDelPlazo } from '../../../dominio/cuadrillas/avisos-de-cuadrilla.js';
import { esJornadaAntigua } from '../../../dominio/cuadrillas/jornada-antigua.js';
import type { PersonaFueraDeLaFechaDto, PersonaPorRevisar } from '../../dto/datos-para-el-reparto.dto.js';
import type * as dto from '../../dto/dia-de-cuadrilla.dto.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { cuadrillaDelDia, type CuadrillaDelDia } from './revisar-el-dia.js';

export type DependenciasDeApoyo = DependenciasDeDias & {
  modalidadTemporal(operador: Operador): Promise<'hecho' | 'fecha'>;
  posiblesDuplicados(personas: PersonaPorRevisar[]): Promise<boolean[]>;
};

export class DatosParaLasAltasDelDia {
  constructor(private readonly dependencias: DependenciasDeApoyo) {}

  /** Lo que la pantalla necesita antes de dar de alta a alguien desde el día. @throws RecursoNoEncontrado… */
  ejecutar(operador: Operador, consulta: dto.ConsultaDeLaPantalla): Promise<dto.DatosParaLasAltasDelDiaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cuadrilla = await cuadrillaDelDia(this.dependencias, operador, consulta);
      const { politicas, reloj } = this.dependencias;
      const hoy = await reloj.hoy(operador);
      const dias = await politicas.diasParaAvisarJornadaAntigua(operador);
      return {
        vigenteDesde: cuadrilla.vigenteDesde,
        ...(await this.delPuesto(operador, cuadrilla)),
        ...(await this.anteriores(operador, { cuadrilla, fecha: consulta.fecha })),
        diaAtrasado: esJornadaAntigua(consulta.fecha, hoy, dias),
      };
    });
  }

  private async delPuesto(operador: Operador, cuadrilla: CuadrillaDelDia) {
    const { puestos, modalidadTemporal } = this.dependencias;
    const puesto = await puestos.obtener(cuadrilla.puestoId!);
    const plazo = {
      naturalezaDelPuesto: puesto.naturalezaDeLaLabor,
      modalidadTemporal: await modalidadTemporal(operador),
    };
    return { faltaParaElPlazo: datosQueFaltanDelPlazo(cuadrilla, plazo), tipoDePago: puesto.tipoDePago };
  }

  private async anteriores(operador: Operador, { cuadrilla, fecha }: { cuadrilla: CuadrillaDelDia; fecha: string }) {
    const { delReparto, visibles, politicas } = this.dependencias;
    const todas = await delReparto.jornadasAnteriores(cuadrilla.id.valor, fecha);
    const seVen = await visibles.visibles(todas.map(({ jornadaId }) => jornadaId));
    const vistas = todas.filter(({ jornadaId }) => seVen.has(jornadaId));
    return {
      jornadasAnteriores: vistas,
      jornadasAnterioresFueraDeAlcance: todas.length - vistas.length,
      altasConJornadasAnteriores: await politicas.altasConJornadasAnteriores(operador),
    };
  }
}

export class BuscarFueraDelDia {
  constructor(private readonly dependencias: DependenciasDeApoyo) {}

  /** Quien ya está registrado pero no tiene relación ese día, solo entre los que el usuario ve. */
  ejecutar(
    operador: Operador,
    { buscar, fecha }: { buscar: string; fecha: string },
  ): Promise<PersonaFueraDeLaFechaDto[]> {
    const { unidadDeTrabajo, delReparto } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const texto = buscar.trim();
      return texto ? delReparto.sinRelacionEnLaFecha(texto, fecha) : [];
    });
  }
}

export class RevisarDuplicadosDelDia {
  constructor(private readonly dependencias: DependenciasDeApoyo) {}

  /** Antes de guardar: de cada persona nueva, si ya hay alguien con su nombre, sexo y municipio. */
  ejecutar(operador: Operador, personas: PersonaPorRevisar[]): Promise<{ posibles: boolean[] }> {
    const { unidadDeTrabajo, posiblesDuplicados } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({ posibles: await posiblesDuplicados(personas) }));
  }
}
