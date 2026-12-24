import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type {
  FilaDeContratoDeReporte,
  FilaDeRentaDeReporte,
  ReporteDeCalendarioDeRentas,
  ReporteDeContratos,
  TotalDeRenta,
} from '../../servicios/tipos-de-reportes';
import { decimalesDe } from '../superficie/edicion-de-superficie';
import {
  ETIQUETAS_DE_CLASE,
  ETIQUETAS_DE_ESTADO_DE_CUOTA,
  ETIQUETAS_DE_PAGADOR_DEL_IUSI,
  ETIQUETAS_DE_PERIODICIDAD,
  etiquetaDe,
} from './etiquetas-de-parcelas';
import type { ColumnaDeVista, FilaDeVista, Formatos, VistaDeReporte } from './tipos-de-vista';

const COLUMNAS_DE_CONTRATOS: ColumnaDeVista[] = [
  { clave: 'contrato', titulo: 'Contrato' },
  { clave: 'contraparte', titulo: 'Contraparte' },
  { clave: 'clase', titulo: 'Clase' },
  { clave: 'lado', titulo: 'Lado' },
  { clave: 'localidad', titulo: 'Localidad' },
  { clave: 'parcelas', titulo: 'Parcelas' },
  { clave: 'superficie', titulo: 'Superficie (m²)', derecha: true },
  { clave: 'renta', titulo: 'Renta' },
  { clave: 'vence', titulo: 'Vence' },
  { clave: 'inscrito', titulo: 'Inscrito' },
  { clave: 'iusi', titulo: 'IUSI a cargo de' },
  { clave: 'avisos', titulo: 'Avisos' },
];

const COLUMNAS_DE_CALENDARIO: ColumnaDeVista[] = [
  { clave: 'vencimiento', titulo: 'Vencimiento' },
  { clave: 'contrato', titulo: 'Contrato' },
  { clave: 'contraparte', titulo: 'Contraparte' },
  { clave: 'lado', titulo: 'Lado' },
  { clave: 'localidad', titulo: 'Localidad' },
  { clave: 'cuota', titulo: 'Cuota', derecha: true },
  { clave: 'monto', titulo: 'Monto o cantidad', derecha: true },
  { clave: 'estado', titulo: 'Estado' },
  { clave: 'referencia', titulo: 'Referencia' },
];

const COLUMNAS_DE_TOTALES: ColumnaDeVista[] = [
  { clave: 'total', titulo: 'Total' },
  { clave: 'pendiente', titulo: 'Pendiente', derecha: true },
  { clave: 'documentada', titulo: 'Documentada', derecha: true },
  { clave: 'omitida', titulo: 'Omitida', derecha: true },
];

interface DatosDeRenta {
  monto: string | null;
  moneda: string | null;
  cantidad: string | null;
  unidadDeEspecie: string | null;
  producto: string | null;
  porcentajeDeCosecha: string | null;
}

/** La renta en palabras: dinero, cantidad de un producto o porcentaje de la cosecha. */
export function textoDeRenta(datos: DatosDeRenta, formatos: Formatos): string {
  if (datos.monto !== null) return formatos.monto(datos.monto, datos.moneda ?? undefined);
  if (datos.cantidad !== null)
    return `${formatos.cantidad(datos.cantidad)} ${datos.unidadDeEspecie ?? ''} de ${datos.producto ?? ''}`.replace(
      /\s+/g,
      ' ',
    );
  if (datos.porcentajeDeCosecha !== null)
    return `${datos.porcentajeDeCosecha} % de la cosecha de ${datos.producto ?? ''}`.trim();
  return 'Sin renta';
}

function rentaDeContrato(fila: FilaDeContratoDeReporte, formatos: Formatos): string {
  const renta = textoDeRenta(
    {
      monto: fila.montoPorPeriodo,
      moneda: fila.moneda,
      cantidad: fila.cantidadPorPeriodo,
      unidadDeEspecie: fila.unidadDeEspecie,
      producto: fila.producto,
      porcentajeDeCosecha: fila.porcentajeDeCosecha,
    },
    formatos,
  );
  const periodo = fila.periodicidad ? ` por ${etiquetaDe(ETIQUETAS_DE_PERIODICIDAD, fila.periodicidad)}` : '';
  return fila.formaDeRenta === null ? renta : `${renta}${periodo}`;
}

function avisosDeContrato(fila: FilaDeContratoDeReporte): string {
  return [fila.debeInscribirse ? 'Debe inscribirse' : '', fila.vencePronto ? 'Vence pronto' : '']
    .filter(Boolean)
    .join(' · ');
}

function filaDeContrato(fila: FilaDeContratoDeReporte, formatos: Formatos): FilaDeVista {
  return {
    id: fila.contratoId,
    celdas: {
      contrato: numeroConAnio(fila.numero, fila.anio, '/'),
      contraparte: fila.contraparte,
      clase: etiquetaDe(ETIQUETAS_DE_CLASE, fila.clase),
      lado: fila.lado === 'recibido' ? 'Recibido' : 'Otorgado',
      localidad: fila.localidadNombre,
      parcelas: fila.parcelas,
      superficie: formatos.cantidad(fila.superficieM2, decimalesDe('m2')),
      renta: rentaDeContrato(fila, formatos),
      vence: fila.fechaDeFin ? formatos.fecha(fila.fechaDeFin) : 'Indefinido',
      inscrito: fila.inscrito ? 'Sí' : 'No',
      iusi: etiquetaDe(ETIQUETAS_DE_PAGADOR_DEL_IUSI, fila.iusiACargoDe),
      avisos: avisosDeContrato(fila),
    },
  };
}

/** Contratos de tenencia vigentes a una fecha, con los que deben inscribirse y los que vencen pronto. */
export function vistaDeContratos(reporte: ReporteDeContratos, formatos: Formatos): VistaDeReporte {
  return {
    cifras: [
      { etiqueta: 'Contratos vigentes', valor: String(reporte.filas.length) },
      { etiqueta: 'Deben inscribirse', valor: String(reporte.filas.filter((fila) => fila.debeInscribirse).length) },
      { etiqueta: 'Vencen pronto', valor: String(reporte.filas.filter((fila) => fila.vencePronto).length) },
    ],
    totales: null,
    tabla: {
      descripcion: 'Contratos de tenencia vigentes a la fecha elegida',
      columnas: COLUMNAS_DE_CONTRATOS,
      filas: reporte.filas.map((fila) => filaDeContrato(fila, formatos)),
    },
  };
}

function filaDeCuota(fila: FilaDeRentaDeReporte, formatos: Formatos): FilaDeVista {
  return {
    id: fila.cuotaId,
    celdas: {
      vencimiento: formatos.fecha(fila.vencimiento),
      contrato: numeroConAnio(fila.contratoNumero, fila.contratoAnio, '/'),
      contraparte: fila.contraparte,
      lado: fila.lado === 'recibido' ? 'Recibido' : 'Otorgado',
      localidad: fila.localidadNombre,
      cuota: String(fila.numero),
      monto: textoDeRenta(fila, formatos),
      estado: etiquetaDe(ETIQUETAS_DE_ESTADO_DE_CUOTA, fila.estado),
      referencia: formatos.texto(fila.referencia),
    },
  };
}

/** Un total en dinero se muestra con su moneda; uno en especie, como cantidad (la etiqueta ya trae producto y unidad). */
function filaDeTotal(total: TotalDeRenta, formatos: Formatos): FilaDeVista {
  const valor = (texto: string): string =>
    total.tipo === 'moneda' ? formatos.monto(texto, total.etiqueta) : formatos.cantidad(texto);
  return {
    id: `${total.tipo}-${total.etiqueta}`,
    celdas: {
      total: total.etiqueta,
      pendiente: valor(total.pendiente),
      documentada: valor(total.documentada),
      omitida: valor(total.omitida),
    },
  };
}

/** Calendario de rentas: las cuotas por vencimiento y los totales por moneda y por especie. */
export function vistaDeCalendarioDeRentas(reporte: ReporteDeCalendarioDeRentas, formatos: Formatos): VistaDeReporte {
  return {
    cifras: [
      { etiqueta: 'Cuotas', valor: String(reporte.filas.length) },
      { etiqueta: 'Pendientes', valor: String(reporte.filas.filter((fila) => fila.estado === 'pendiente').length) },
    ],
    totales: reporte.totales.length
      ? {
          descripcion: 'Totales de las cuotas por moneda y por producto, según su estado',
          columnas: COLUMNAS_DE_TOTALES,
          filas: reporte.totales.map((total) => filaDeTotal(total, formatos)),
        }
      : null,
    tabla: {
      descripcion: 'Cuotas de renta por fecha de vencimiento',
      columnas: COLUMNAS_DE_CALENDARIO,
      filas: reporte.filas.map((fila) => filaDeCuota(fila, formatos)),
    },
  };
}
