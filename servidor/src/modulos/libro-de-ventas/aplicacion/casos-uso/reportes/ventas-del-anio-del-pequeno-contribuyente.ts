import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { avanceDelLimiteAnual, type MesDelLimite } from '../../../dominio/reportes/avance-del-limite-anual.js';
import { limiteDelAnio } from '../../../dominio/libro/limite-del-pequeno-contribuyente.js';
import { anioDelReporte } from '../../../dominio/reportes/rango-de-periodos.js';
import { quetzales } from '../../dto/reportes.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';

export interface ParametrosDelAnio {
  anio: number;
}

export interface VentasDelAnio extends ParametrosDelAnio {
  /** En centavos; nulo si la instalación no tiene límite para ese año ni uno anterior. */
  limite: number | null;
  meses: MesDelLimite[];
}

export interface VentasDelAnioDto {
  anio: number;
  limite: string | null;
  ventasDelAnio: string;
  meses: Array<Omit<MesDelLimite, 'ventas' | 'acumulado'> & { ventas: string; acumulado: string }>;
}

const filaDeExcel = (mes: MesDelLimite): unknown[] => [
  mes.periodo.slice(0, 7),
  quetzales(mes.ventas),
  quetzales(mes.acumulado),
  mes.porcentajeDelLimite ?? '',
  mes.aviso ?? '',
];

/**
 * Ventas del año mes a mes contra el límite anual del pequeño contribuyente (el de ese año, o el último anterior
 * configurado). Suma lo vendido sin IVA, con las notas de crédito restando, igual que el aviso del libro (§7.6).
 */
export const ventasDelAnioDelPequenoContribuyente: DefinicionDeReporte<
  ParametrosDelAnio,
  VentasDelAnio,
  VentasDelAnioDto
> = {
  clave: 'ventas-del-anio-del-pequeno-contribuyente',
  parametros: (solicitud, hoy) => ({ anio: anioDelReporte(solicitud.anio, hoy) }),
  sufijoDelArchivo: ({ anio }) => String(anio),
  async armar({ ventas, limites, operador }, { anio }) {
    const limite = limiteDelAnio(await limites.porAnio(operador), anio);
    return { anio, limite, meses: avanceDelLimiteAnual(anio, await ventas.ventasDelAnioPorMes(anio), limite) };
  },
  dto: ({ anio, limite, meses }) => ({
    anio,
    limite: limite === null ? null : deCentavos(limite),
    ventasDelAnio: deCentavos(meses.at(-1)?.acumulado ?? 0),
    meses: meses.map((mes) => ({ ...mes, ventas: deCentavos(mes.ventas), acumulado: deCentavos(mes.acumulado) })),
  }),
  hoja: ({ limite, meses }) => ({
    nombre: 'Ventas del año',
    encabezados: ['Mes', 'Ventas', 'Acumulado', '% del límite', 'Aviso'],
    filas: [...meses.map(filaDeExcel), ['Límite anual', limite === null ? '' : quetzales(limite), '', '', '']],
  }),
};
