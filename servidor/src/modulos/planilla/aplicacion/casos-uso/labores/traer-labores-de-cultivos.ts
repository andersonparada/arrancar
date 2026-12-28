import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { TipoDeLaborSinEnlace } from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import { Labor } from '../../../dominio/labor.js';
import { textoNormalizado } from '../../../dominio/texto-normalizado.js';
import type { SolicitudDeForma } from '../../dto/labor.dto.js';
import type { LaboresEnCultivos } from '../../puertos/labores-en-cultivos.js';
import { datosDeLaForma } from './datos-de-la-forma.js';
import { ponerTrabajoComun } from './poner-trabajo-comun.js';
import type { DependenciasDeLabores } from './dependencias-de-labores.js';

export type DependenciasDeTraer = DependenciasDeLabores & { cultivos: LaboresEnCultivos };

/** El mayor largo del nombre de una labor de Planilla. */
const MAXIMO_DEL_NOMBRE = 60;

const nombreDeLabor = (nombre: string) => nombre.slice(0, MAXIMO_DEL_NOMBRE).trim();

/** Por día con el jornal de cada quien, o a destajo en la unidad que el tipo de labor sugiere. Sin precio. */
const formaPara = ({ unidadSugerida }: TipoDeLaborSinEnlace): SolicitudDeForma => ({
  variante: null,
  forma: unidadSugerida ? 'destajo' : 'dia',
  unidad: unidadSugerida,
  medida: null,
  usaJornalDeLaPersona: !unidadSugerida,
  seSumaAlDia: false,
  cantidadPropuesta: 'por_persona',
  m2PorUnidad: null,
  conceptoId: null,
  predeterminada: true,
});

const noEsDeSiembras = ({ destinoDelCosto }: { destinoDelCosto: string | null }): boolean =>
  destinoDelCosto !== null && destinoDelCosto !== 'comun_del_campo';

export interface LoTraido {
  creadas: number;
  enlazadas: number;
  /** Las que ya existían sin destino y quedaron como trabajo común del campo. */
  conDestino: number;
  /** Los nombres de las labores que no se enlazaron porque ya tienen otro destino. */
  saltadas: string[];
}

export class TraerLaboresDeCultivos {
  constructor(private readonly dependencias: DependenciasDeTraer) {}

  /**
   * Cada tipo de labor sin enlace queda enlazado con la labor del mismo nombre, que se crea si falta. Si los jornales
   * salen de Planilla, toda labor enlazada sin destino queda como trabajo común, si quien trae también puede editar
   * labores. Repetirlo no duplica nada. La labor que ya dijo que no es de las siembras (producción, como la de los
   * animales, administración o ventas) no se enlaza: su jornal no debe poder llegar a una siembra.
   * @throws ModuloNoDisponible con Cultivos apagado.
   */
  ejecutar(operador: Operador, { puedeEditar }: { puedeEditar: boolean }): Promise<LoTraido> {
    const { unidadDeTrabajo, cultivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { seDice } = await cultivos.enlaces(operador);
      const { enlaces, creadas, saltadas } = await this.emparejar(operador, seDice);
      const { enlazados } = await cultivos.enlazar(operador, enlaces);
      const conDestino = seDice && puedeEditar ? await this.darDestino(operador) : 0;
      return { creadas, enlazadas: enlazados, conDestino, saltadas };
    });
  }

  /** La labor de cada tipo sin enlace, por su nombre; crea las que faltan y aparta las que ya tienen otro destino. */
  private async emparejar(operador: Operador, seDice: boolean) {
    const { cultivos, consultas } = this.dependencias;
    const tipos = await cultivos.tiposSinEnlace(operador);
    const existentes = await consultas.listar();
    const porNombre = new Map(existentes.map((l) => [textoNormalizado(l.nombre), l.id]));
    const fueraDeSiembras = new Map(existentes.filter(noEsDeSiembras).map((l) => [l.id, l.nombre]));
    const saltadas = new Set<string>();
    const enlaces = [];
    let creadas = 0;
    for (const tipo of tipos) {
      const llave = textoNormalizado(nombreDeLabor(tipo.nombre));
      if (!porNombre.has(llave)) {
        porNombre.set(llave, await this.crear(operador, tipo, seDice ? 'comun_del_campo' : null));
        creadas += 1;
      }
      const laborId = porNombre.get(llave)!;
      const saltada = fueraDeSiembras.get(laborId);
      if (saltada === undefined) enlaces.push({ tipoDeLaborId: tipo.tipoDeLaborId, laborId });
      else saltadas.add(saltada);
    }
    return { enlaces, creadas, saltadas: [...saltadas] };
  }

  private async darDestino(operador: Operador): Promise<number> {
    return ponerTrabajoComun(this.dependencias, (await this.dependencias.cultivos.enlaces(operador)).enlazados);
  }

  /**
   * Si los jornales salen de Planilla, nace como trabajo común: lo anotado sin siembra se reparte entre las siembras. Si
   * se llevan en Cultivos queda sin destino, para que el mismo trabajo no llegue también a la bolsa.
   */
  private async crear(
    operador: Operador,
    tipo: TipoDeLaborSinEnlace,
    destinoDelCosto: 'comun_del_campo' | null,
  ): Promise<string> {
    const { labores } = this.dependencias;
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    const datos = { destinoDelCosto, actividad: null, construccionOMejora: false, peligrosa: false };
    const labor = Labor.crear(empresaId, { ...datos, nombre: nombreDeLabor(tipo.nombre) });
    await labores.agregar(labor);
    const forma = await datosDeLaForma(this.dependencias, operador, { solicitud: formaPara(tipo), actual: null });
    await labores.agregarForma(FormaDeLabor.crear({ empresaId, laborId: labor.id }, forma));
    return labor.id.valor;
  }
}
