import { onMounted, reactive } from 'vue';
import {
  apiReportes,
  type HechoSinPartida,
  type PaginaDeReporte,
  type PartidaDeUnOrigen,
} from '../../servicios/reportes.api';
import { errorDeFecha, errorDeRango, esIdentificador, fechaIso, rangoDelMes, sinVacios } from './filtros-de-reporte';
import { corteDesdeLaDireccion } from './momento-del-cierre';
import { usarReporte } from './usar-reporte';

const LIMITE = 50;

const unirPaginas = <T>(anterior: PaginaDeReporte<T>, nueva: PaginaDeReporte<T>): PaginaDeReporte<T> => ({
  total: nueva.total,
  elementos: [...anterior.elementos, ...nueva.elementos],
});

/** Si hay una fecha puesta, debe formar un rango bueno con la otra; los dos extremos son opcionales. */
const errorDeRangoOpcional = (desde: string, hasta: string): Record<string, string> =>
  desde && hasta ? errorDeRango(desde, hasta) : {};

/**
 * El Balance de comprobación al corte; sin «desde» el servidor empieza el 1 de enero del año del corte. Si la
 * dirección trae un corte, abre con él y ya generado.
 */
export function usarReporteDelBalance(consulta: Record<string, unknown> = {}) {
  const pedido = corteDesdeLaDireccion(consulta);
  const filtros = reactive({
    hasta: pedido?.hasta ?? fechaIso(new Date()),
    desde: '',
    nivel: '',
    antesDelCierre: pedido?.antesDelCierre ?? '',
  });
  const base = usarReporte(filtros, {
    validar: (f) => {
      const sinCorte = errorDeFecha(f.hasta, 'de corte');
      if (sinCorte) return { hasta: sinCorte };
      return f.desde && f.desde > f.hasta
        ? { desde: 'La fecha inicial es posterior al corte. Corríjala o déjela vacía.' }
        : {};
    },
    traer: (f) => apiReportes.balance(sinVacios(f)),
  });
  onMounted(() => pedido && base.generar());
  return { filtros, ...base };
}

/** El auxiliar de una cuenta por tercero; la cuenta es obligatoria y el tercero, opcional. */
export function usarReporteDelAuxiliar() {
  const filtros = reactive({ ...rangoDelMes(), cuentaId: '', terceroId: '' });
  const base = usarReporte(filtros, {
    validar: (f) => ({
      ...errorDeRango(f.desde, f.hasta),
      ...(f.cuentaId ? {} : { cuentaId: 'Elija la cuenta que quiere revisar.' }),
    }),
    traer: (f) => apiReportes.auxiliar(sinVacios(f)),
  });
  return { filtros, ...base };
}

/** Lo que no llegó a contabilidad: hechos con error o pendientes y eventos sin hecho. */
export function usarReporteDeHechos(codigo = '') {
  const filtros = reactive({ desde: '', hasta: '', codigo });
  const base = usarReporte(filtros, {
    validar: (f) => errorDeRangoOpcional(f.desde, f.hasta),
    traer: (f, pagina): Promise<PaginaDeReporte<HechoSinPartida>> =>
      apiReportes.hechosSinPartida(sinVacios({ ...f, pagina, limite: LIMITE })),
    unir: unirPaginas,
  });
  return { filtros, ...base };
}

/** Qué partida hizo cada documento de otro módulo. */
export function usarReporteDeOrigenes() {
  const filtros = reactive({ modulo: '', documentoId: '', desde: '', hasta: '' });
  const base = usarReporte(filtros, {
    validar: (f) => ({
      ...errorDeRangoOpcional(f.desde, f.hasta),
      ...(f.documentoId && !esIdentificador(f.documentoId)
        ? { documentoId: 'El identificador del documento no es válido. Cópielo completo desde la ficha del documento.' }
        : {}),
    }),
    traer: (f, pagina): Promise<PaginaDeReporte<PartidaDeUnOrigen>> =>
      apiReportes.partidasPorOrigen(sinVacios({ ...f, pagina, limite: LIMITE })),
    unir: unirPaginas,
  });
  return { filtros, ...base };
}

/** Las cuadraturas al corte, calculadas al momento. */
export function usarReporteDeCuadraturas() {
  const filtros = reactive({ corte: fechaIso(new Date()) });
  const base = usarReporte(filtros, {
    validar: (f) => {
      const falta = errorDeFecha(f.corte, 'de corte');
      return falta ? { corte: falta } : {};
    },
    traer: (f) => apiReportes.cuadraturas(sinVacios(f)),
  });
  return { filtros, ...base };
}
