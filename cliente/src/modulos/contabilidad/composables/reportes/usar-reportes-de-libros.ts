import { reactive } from 'vue';
import { apiReportes, type Diario, type Mayor } from '../../servicios/reportes.api';
import { errorDeRango, rangoDelMes, sinVacios } from './filtros-de-reporte';
import { usarReporte } from './usar-reporte';

const LIMITE = 50;

/** El Libro Diario: del primero del mes a hoy, por tipo; «Ver más» agrega partidas sin perder el total del rango. */
export function usarReporteDelDiario() {
  const filtros = reactive({ ...rangoDelMes(), tipo: '' });
  const base = usarReporte(filtros, {
    validar: (f) => errorDeRango(f.desde, f.hasta),
    traer: (f, pagina): Promise<Diario> => apiReportes.diario(sinVacios({ ...f, pagina, limite: LIMITE })),
    unir: (anterior, nueva) => ({ ...nueva, partidas: [...anterior.partidas, ...nueva.partidas] }),
  });
  return { filtros, ...base };
}

/** El Libro Mayor: una cuenta, un rango de códigos o todas las cuentas con movimiento; pagina por cuenta. */
export function usarReporteDelMayor() {
  const filtros = reactive({ ...rangoDelMes(), cuentaId: '', codigoDesde: '', codigoHasta: '' });
  const base = usarReporte(filtros, {
    validar: (f) => errorDeRango(f.desde, f.hasta),
    traer: (f, pagina): Promise<Mayor> => {
      const codigos = f.cuentaId ? {} : { codigoDesde: f.codigoDesde, codigoHasta: f.codigoHasta };
      return apiReportes.mayor(
        sinVacios({ desde: f.desde, hasta: f.hasta, cuentaId: f.cuentaId, ...codigos, pagina, limite: LIMITE }),
      );
    },
    unir: (anterior, nueva) => ({ ...nueva, cuentas: [...anterior.cuentas, ...nueva.cuentas] }),
  });
  return { filtros, ...base };
}
