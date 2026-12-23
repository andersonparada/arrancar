import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { datosQueFaltanDelPlazo } from '../../../dominio/cuadrillas/avisos-de-cuadrilla.js';
import type { Cuadrilla } from '../../../dominio/cuadrillas/cuadrilla.js';
import { esJornadaAntigua } from '../../../dominio/cuadrillas/jornada-antigua.js';
import type { JornadaDeCuadrilla } from '../../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import { cuadrillaExistente } from '../cuadrillas/dependencias-de-cuadrillas.js';
import type {
  DatosParaLasAltasDto,
  PersonaFueraDeLaFechaDto,
  PersonaPorRevisar,
} from '../../dto/datos-para-el-reparto.dto.js';
import type { Operador } from './dependencias-de-jornadas.js';
import type { DependenciasDelReparto } from './dependencias-del-reparto.js';

export type DependenciasDeDatosDelReparto = DependenciasDelReparto & {
  modalidadTemporal(operador: Operador): Promise<'hecho' | 'fecha'>;
  posiblesDuplicados(personas: PersonaPorRevisar[]): Promise<boolean[]>;
};

/** La jornada propia y vigente que se va a repartir. */
async function jornadaPorRepartir(
  { jornadas }: DependenciasDelReparto,
  jornadaId: string,
): Promise<JornadaDeCuadrilla> {
  const jornada = await jornadas.buscar(Identificador.desde(jornadaId));
  if (!jornada) throw new RecursoNoEncontrado('La jornada');
  jornada.exigirRepartible();
  return jornada;
}

export class DatosParaLasAltas {
  constructor(private readonly dependencias: DependenciasDeDatosDelReparto) {}

  /** @throws RecursoNoEncontrado, JornadaDeContratista o JornadaAnulada */
  ejecutar(operador: Operador, jornadaId: string): Promise<DatosParaLasAltasDto> {
    const { unidadDeTrabajo, cuadrillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const jornada = await jornadaPorRepartir(this.dependencias, jornadaId);
      const cuadrilla = await cuadrillaExistente(cuadrillas, jornada.instantanea().cuadrillaId);
      const { fecha } = jornada.instantanea();
      return {
        cuadrillaId: cuadrilla.id.valor,
        fecha,
        vigenteDesde: cuadrilla.instantanea().vigenteDesde,
        ...(await this.delPuesto(operador, { cuadrilla, jornada })),
        ...(await this.anteriores(operador, { cuadrilla, fecha })),
        jornadaAntigua: await this.esAntigua(operador, fecha),
      };
    });
  }

  private async delPuesto(
    operador: Operador,
    { cuadrilla, jornada }: { cuadrilla: Cuadrilla; jornada: JornadaDeCuadrilla },
  ) {
    const { puestos, modalidadTemporal } = this.dependencias;
    const datos = cuadrilla.instantanea();
    const puesto = await puestos.obtener(datos.puestoId!);
    const { conceptoDeUnidadesId } = jornada.instantanea();
    const plazo = {
      naturalezaDelPuesto: puesto.naturalezaDeLaLabor,
      modalidadTemporal: await modalidadTemporal(operador),
    };
    return {
      faltaParaElPlazo: datosQueFaltanDelPlazo(datos, plazo),
      tipoDePago: puesto.tipoDePago,
      cobraLasUnidades: puesto.conceptos.some(({ conceptoId }) => conceptoId === conceptoDeUnidadesId),
    };
  }

  private async anteriores(operador: Operador, { cuadrilla, fecha }: { cuadrilla: Cuadrilla; fecha: string }) {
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

  private async esAntigua(operador: Operador, fecha: string): Promise<boolean> {
    const { reloj, politicas } = this.dependencias;
    return esJornadaAntigua(fecha, await reloj.hoy(operador), await politicas.diasParaAvisarJornadaAntigua(operador));
  }
}

export class BuscarFueraDeLaFecha {
  constructor(private readonly dependencias: DependenciasDeDatosDelReparto) {}

  /** Quien ya está registrado pero no tiene relación ese día, solo entre los que el usuario ve. */
  ejecutar(operador: Operador, jornadaId: string, buscar: string): Promise<PersonaFueraDeLaFechaDto[]> {
    const { unidadDeTrabajo, delReparto } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const jornada = await jornadaPorRepartir(this.dependencias, jornadaId);
      const texto = buscar.trim();
      return texto ? delReparto.sinRelacionEnLaFecha(texto, jornada.instantanea().fecha) : [];
    });
  }
}

export class RevisarPosiblesDuplicados {
  constructor(private readonly dependencias: DependenciasDeDatosDelReparto) {}

  /** Antes de guardar: de cada persona nueva, si ya hay alguien con su nombre, sexo y municipio. */
  ejecutar(operador: Operador, jornadaId: string, personas: PersonaPorRevisar[]): Promise<{ posibles: boolean[] }> {
    const { unidadDeTrabajo, posiblesDuplicados } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await jornadaPorRepartir(this.dependencias, jornadaId);
      return { posibles: await posiblesDuplicados(personas) };
    });
  }
}
