import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { DESTINOS_DE_SALIDA, type DestinoDeSalida } from '../../../dominio/salidas/tipos-de-salida.js';
import type {
  AjusteLeido,
  AnotadoDespuesDeUnAjuste,
  ConsultasDelControlDelGuardado,
  ConteoLeido,
  SalidaLeida,
} from '../../puertos/puertos-del-control-del-guardado.js';

type ConMonto<T extends { montoCentavos: number }> = Omit<T, 'montoCentavos'> & { monto: string };

export interface TotalDeUnDestinoDto {
  destino: DestinoDeSalida;
  cantidad: number;
  total: string;
}

export interface ControlDelGuardadoDto {
  /** Las que no fueron al banco, también las anuladas. */
  salidas: ConMonto<SalidaLeida>[];
  /** Las del banco, sin el módulo Bancos: se comprueban con el estado de cuenta. */
  porComprobar: ConMonto<SalidaLeida>[];
  /** Lo que seguía vigente al final del período. */
  salidasPorDestino: TotalDeUnDestinoDto[];
  conteos: Array<Omit<ConteoLeido, 'contadoCentavos' | 'esperadoCentavos'> & ConteoEnTexto>;
  ajustes: ConMonto<AjusteLeido>[];
  anotadoDespuesDeUnAjuste: ConMonto<AnotadoDespuesDeUnAjuste>[];
}

interface ConteoEnTexto {
  contado: string;
  esperado: string;
  diferencia: string;
}

const conMonto = <T extends { montoCentavos: number }>({ montoCentavos, ...fila }: T): ConMonto<T> => ({
  ...fila,
  monto: deCentavos(montoCentavos),
});

export function totalesPorDestino(salidas: readonly SalidaLeida[], { desde, hasta }: { desde: string; hasta: string }) {
  const vigentes = salidas.filter(
    ({ fecha, fechaDeAnulacion }) => fecha >= desde && (fechaDeAnulacion === null || fechaDeAnulacion > hasta),
  );
  return DESTINOS_DE_SALIDA.flatMap((destino): TotalDeUnDestinoDto[] => {
    const suyas = vigentes.filter((salida) => salida.destino === destino);
    const total = suyas.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
    return suyas.length === 0 ? [] : [{ destino, cantidad: suyas.length, total: deCentavos(total) }];
  });
}

const conteoEnTexto = ({ contadoCentavos, esperadoCentavos, ...conteo }: ConteoLeido) => ({
  ...conteo,
  contado: deCentavos(contadoCentavos),
  esperado: deCentavos(esperadoCentavos),
  diferencia: deCentavos(contadoCentavos - esperadoCentavos),
});

export async function leerElControlDelGuardado(
  consultas: ConsultasDelControlDelGuardado,
  rango: { desde: string; hasta: string },
): Promise<ControlDelGuardadoDto> {
  const salidas = await consultas.salidas(rango);
  return {
    salidas: salidas.filter(({ destino }) => destino !== 'banco').map(conMonto),
    porComprobar: salidas.filter(({ destino }) => destino === 'banco').map(conMonto),
    salidasPorDestino: totalesPorDestino(salidas, rango),
    conteos: (await consultas.conteos(rango)).map(conteoEnTexto),
    ajustes: (await consultas.ajustes(rango)).map(conMonto),
    anotadoDespuesDeUnAjuste: (await consultas.anotadoDespuesDeUnAjuste(rango)).map(conMonto),
  };
}
