import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { contratosDeArriba } from '../../../dominio/contratos-de-arriba.js';
import { lineaDe } from '../../../dominio/contratos-de-la-rama.js';
import { contratoVigenteEn } from '../../../dominio/vigencia-de-contrato.js';
import { aContratoDeLaRama, madresDe } from '../../cobertura-de-contratos.js';
import type { ContratoQueCubreDto } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';
import { conBanderasDeInscripcion } from './ficha-del-contrato.js';

/**
 * Los contratos recibidos de los terrenos de arriba que cubren una división, para que su ficha no diga que no tiene
 * contrato. No entran los anulados ni los ya terminados; uno vigente con el plazo vencido sí.
 */
export class ContratosQueCubren {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  ejecutar(operador: Operador, parcelaId: string): Promise<ContratoQueCubreDto[]> {
    const { unidadDeTrabajo, reloj, ramas, consultasDeContratos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const arbol = await ramas.de([parcelaId], hoy);
      const madres = madresDe(arbol);
      const linea = lineaDe(parcelaId, madres);
      if (linea.length === 1) return [];
      const todos = await consultasDeContratos.recibidosSobre(linea);
      const vivos = todos.filter((c) => c.estado === 'vigente' || contratoVigenteEn(c, hoy));
      const cubren = contratosDeArriba({ parcelaId, hoy }, madres, vivos.map(aContratoDeLaRama));
      const contratos = await conBanderasDeInscripcion(this.dependencias, operador, vivos);
      const nombres = new Map(arbol.map((nodo) => [nodo.parcelaId, nodo.nombre]));
      return cubren.map(({ contratoId, terrenoId, situacion, otro }) => ({
        contrato: contratos.find(({ id }) => id === contratoId)!,
        terrenoNombre: nombres.get(terrenoId)!,
        situacion,
        mandaOtro: otro && { contratoId: otro.contratoId, numero: otro.numero, hasta: otro.hasta },
      }));
    });
  }
}
