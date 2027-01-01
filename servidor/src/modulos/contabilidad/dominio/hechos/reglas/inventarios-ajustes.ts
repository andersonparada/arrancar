import type { DatosComunes, RenglonDeEvento } from '../../../../core/contratos/inventarios.contratos.js';
import type { EventoParaRegla, LineaPlanificada, PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { RECUPERACION_DE_COSTOS } from './recuperacion-de-costos.js';
import { glosaDe } from './glosas.js';
import {
  costoDeVentas,
  inventario,
  ORIGENES_DE_INVENTARIOS,
  planDePartida,
  ReglaDeInventarios,
  tipoDe,
} from './inventarios-comunes.js';
import {
  cuentaDeLaMerma,
  cuentaDeLaSalidaEspecial,
  cuentaDelConsumo,
  cuentaDelFaltante,
  type DestinoDeLaSalida,
} from './inventarios-destinos.js';

type DestinoOriginal = DestinoDeLaSalida & {
  documentoId: string;
  clase: string;
  causa?: string | null;
  conSoporte?: boolean | null;
};

type Renglon = RenglonDeEvento & {
  causa: string;
  conSoporte?: boolean | null;
  destinoDelSobrante: string | null;
  destinoOriginal: DestinoOriginal | null;
};

type DatosDeAjuste = Omit<DatosComunes, 'renglones'> & { numeroDeAjuste: number; renglones: Renglon[] };

/**
 * La cuenta donde había quedado la salida que un error de registro corrige. Sin la marca del faltante: el Haber corrige
 * a otro documento y el soporte posterior de este no debe restarlo de sus propios faltantes.
 */
function cuentaDelOriginal(original: DestinoOriginal, evento: EventoParaRegla, tipo: string) {
  if (original.clase === 'salida_especial') return cuentaDeLaSalidaEspecial(original.causa);
  if (original.clase === 'ajuste' && original.causa === 'merma_normal') return cuentaDeLaMerma(tipo);
  if (original.clase === 'ajuste') return { ...cuentaDelFaltante(original.conSoporte), descripcion: undefined };
  return cuentaDelConsumo(original, evento);
}

/** Un sobrante va a otros ingresos o rebaja el costo de ventas, según la variable de la empresa (INV-P11). */
function abonoDelSobrante(renglon: Renglon, tipo: string): LineaPlanificada {
  const monto = { haber: renglon.costoCentavos };
  if (renglon.destinoDelSobrante === 'menor_costo_de_ventas') return costoDeVentas(tipo, monto);
  return { rol: 'otros_ingresos', debe: 0, ...monto };
}

/** Faltante: a su cuenta según el soporte. Sobrante y error de registro: vuelven al inventario. */
function lineasDelRenglon(renglon: Renglon, evento: EventoParaRegla): LineaPlanificada[] {
  const tipo = tipoDe(renglon.tipoDeInventario, evento);
  const monto = renglon.costoCentavos;
  const original = renglon.destinoOriginal;
  if (original) {
    return [inventario(tipo, { debe: monto }), { ...cuentaDelOriginal(original, evento, tipo), debe: 0, haber: monto }];
  }
  if (renglon.causa === 'sobrante') return [inventario(tipo, { debe: monto }), abonoDelSobrante(renglon, tipo)];
  const cuenta = renglon.causa === 'merma_normal' ? cuentaDeLaMerma(tipo) : cuentaDelFaltante(renglon.conSoporte);
  return [{ ...cuenta, debe: monto, haber: 0 }, inventario(tipo, { haber: monto })];
}

/**
 * Lo corregido de un documento de un ejercicio anterior va a otros ingresos solo si su cuenta era de resultados: lo de
 * balance (el retiro del dueño, la obra) vuelve a la suya, porque nunca fue gasto. Si lo recogió la apertura, a la
 * transitoria. Las listas llevan todo el Haber de la partida.
 */
function segunElCorregido(documentoId: string, lineas: LineaPlanificada[]): PartidaPlanificada['segunElOrigen'] {
  const haber = lineas.filter((linea) => linea.haber > 0);
  const cambiando = (cuenta: Pick<LineaPlanificada, 'rol' | 'llave'>) =>
    haber.map((linea) => ({ ...cuenta, debe: 0, haber: linea.haber }));
  return {
    origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId },
    ejercicioAnterior: cambiando(RECUPERACION_DE_COSTOS),
    conservarBalance: true,
    recogidoPorLaApertura: cambiando({ rol: 'apertura_por_regularizar' }),
  };
}

/** Los renglones por documento corregido (`null`: faltantes y sobrantes), porque cada partida depende de uno solo. */
function porDocumentoCorregido(renglones: readonly Renglon[]): Map<string | null, Renglon[]> {
  const grupos = new Map<string | null, Renglon[]>();
  for (const renglon of renglones) {
    const clave = renglon.destinoOriginal?.documentoId ?? null;
    grupos.set(clave, [...(grupos.get(clave) ?? []), renglon]);
  }
  return grupos;
}

/** Faltantes, sobrantes y errores de registro de un ajuste aprobado. */
export class ReglaDeAjusteDeInventario extends ReglaDeInventarios<DatosDeAjuste> {
  readonly nombres = ['inventarios.ajuste_aprobado'] as const;

  protected planearDatos(datos: DatosDeAjuste, { evento }: { evento: EventoParaRegla }): PlanDeHecho {
    const partidas = [...porDocumentoCorregido(datos.renglones)].map(([corregido, renglones]) => {
      const lineas = renglones.flatMap((renglon) => lineasDelRenglon(renglon, evento));
      return {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Ajuste de inventario ${datos.numeroDeAjuste}`),
        origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
        lineas,
        segunElOrigen: corregido ? segunElCorregido(corregido, lineas) : undefined,
      };
    });
    return partidas.length === 1 ? planDePartida(partidas[0]!) : { tipo: 'partidas', partidas };
  }
}
