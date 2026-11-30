import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { IsrMensualDelPeriodo } from '../../dominio/isr-mensual/clasificacion-del-isr.js';
import type { PagoDeIsrMensual } from '../puertos/puertos-del-isr.js';

export interface FilaDelIsrDto {
  documentoId: string;
  fecha: string;
  tipoDte: string | null;
  serie: string | null;
  numero: string;
  nombre: string;
  base: string;
  clasificacion: 'sujeta_a_retencion' | 'pago_directo';
  retencion: 'esperada' | 'informada' | 'con_constancia' | null;
}

export interface IsrMensualDto {
  periodo: string;
  /** La empresa está en el opcional simplificado ese mes; si no, todo lo demás va vacío. */
  aplica: boolean;
  filas: FilaDelIsrDto[];
  rentasTotales: string;
  ventasExentasDeIva: string;
  rentasConRetencion: string;
  rentasDePagoDirecto: string;
  impuestoDelPagoDirecto: string;
  /** Décimo día hábil del mes siguiente. */
  vencimiento: string;
  pagado: { id: string; pagadoEn: string; numeroDeFormulario: string | null } | null;
  avisos: string[];
}

const SIN_RESULTADO: IsrMensualDelPeriodo = {
  filas: [],
  rentasTotales: 0,
  ventasExentasDeIva: 0,
  rentasConRetencion: 0,
  rentasDePagoDirecto: 0,
  impuestoDelPagoDirecto: 0,
};

export interface DatosDelIsrDto {
  periodo: string;
  aplica: boolean;
  resultado: IsrMensualDelPeriodo | null;
  vencimiento: string;
  pagado: PagoDeIsrMensual | null;
  avisos: string[];
}

/** El ISR mensual como lo ve la pantalla: montos como texto con dos decimales. */
export function dtoDelIsr(datos: DatosDelIsrDto): IsrMensualDto {
  const resultado = datos.resultado ?? SIN_RESULTADO;
  return {
    periodo: datos.periodo.slice(0, 7),
    aplica: datos.aplica,
    filas: resultado.filas.map((fila) => ({ ...fila, base: deCentavos(fila.base) })),
    rentasTotales: deCentavos(resultado.rentasTotales),
    ventasExentasDeIva: deCentavos(resultado.ventasExentasDeIva),
    rentasConRetencion: deCentavos(resultado.rentasConRetencion),
    rentasDePagoDirecto: deCentavos(resultado.rentasDePagoDirecto),
    impuestoDelPagoDirecto: deCentavos(resultado.impuestoDelPagoDirecto),
    vencimiento: datos.vencimiento,
    pagado: datos.pagado
      ? {
          id: datos.pagado.id,
          pagadoEn: datos.pagado.pagadoEn,
          numeroDeFormulario: datos.pagado.numeroDeFormulario,
        }
      : null,
    avisos: datos.avisos,
  };
}
