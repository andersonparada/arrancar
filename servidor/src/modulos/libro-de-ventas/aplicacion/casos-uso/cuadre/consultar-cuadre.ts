import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { anioDe } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { FuenteDeCalendario } from '../../../dominio/calendario-laboral.js';
import { armarElCuadre } from '../../../dominio/cuadre/cuadre-del-periodo.js';
import { notaDelCuadre } from '../../../dominio/libro/factura-de-otro-mes.js';
import { vencimientoDeLaDeclaracionDelIva } from '../../../dominio/plazo-de-anulacion-en-la-sat.js';
import { dtoDelCuadre, type CuadreDto } from '../../dto/cuadre.dto.js';
import type { ControlDePeriodosParaVentas } from '../../puertos/puertos-de-documentos.js';
import type { ConsultasDelCuadre } from '../../puertos/puertos-del-cuadre.js';
import { periodoDelLibro } from '../libro/armar-libro.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDelCuadre;
  control: ControlDePeriodosParaVentas;
  calendario: FuenteDeCalendario;
}

/**
 * El cuadre SAT contra libro de un mes: DTE de la SAT sin registrar, documentos con FEL que la SAT no tiene, anulados
 * en la SAT y vigentes en el libro (con «rectifique ese mes» si el mes ya se declaró, V-11) y montos distintos. Solo
 * informa: no corrige nada.
 */
export class ConsultarCuadre {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, periodo: string): Promise<CuadreDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const mes = periodoDelLibro(periodo);
      const { consultas, control } = this.dependencias;
      const anio = anioDe(mes);
      const calendario = await this.dependencias.calendario.paraAnios([anio, anio + 1]);
      const carga = await consultas.resumenDeLaCarga(mes);
      const cuadre = armarElCuadre({
        periodo: mes,
        ...carga,
        declarado: (await control.estadoDe(mes, false)).declarado,
        vencimientoDeLaDeclaracion: vencimientoDeLaDeclaracionDelIva(mes, calendario),
        sinRegistrar: await consultas.sinRegistrar(mes),
        anuladosEnLaSat: await consultas.anuladosEnLaSat(mes),
        montosDistintos: await consultas.montosDistintos(mes),
        sinDte: await consultas.documentosSinDte(mes),
        deOtroMes: (await consultas.facturasDeOtroMes(mes)).map((factura) => notaDelCuadre(factura, mes)),
      });
      return dtoDelCuadre(cuadre);
    });
  }
}
