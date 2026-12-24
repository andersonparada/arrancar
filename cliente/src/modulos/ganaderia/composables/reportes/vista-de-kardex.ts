import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type { KardexDelAnimal, SeccionDelKardex } from '../../servicios/reportes.api';
import { pesoParaMostrar, type UnidadDePeso } from '../animales/conversion-de-peso';
import { NOMBRES_DE_ORIGEN, NOMBRES_DE_PROPOSITO } from '../animales/textos-de-animales';
import { NOMBRES_DE_CAUSA, NOMBRES_DE_SOPORTE, NOMBRES_DE_TIPO_DE_BAJA } from '../salidas/textos-de-salidas';
import {
  NOMBRES_DE_RESULTADO,
  NOMBRES_DE_TIPO_DE_PARTO,
  NOMBRES_DE_TIPO_DE_SERVICIO,
} from '../reproduccion/textos-de-reproduccion';
import {
  categoriaLegible,
  col,
  fila,
  nombreDePropiedad,
  type FilaDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

type Linea = { fecha: string; clase: string; detalle: string };

const SECCIONES: Record<SeccionDelKardex, string> = {
  pesajes: 'los pesajes',
  sanidad: 'la sanidad',
  reproduccion: 'la reproducción',
  bajas: 'las bajas',
  compra: 'la compra',
};

const unir = (...partes: Array<string | null | undefined | false>): string => partes.filter(Boolean).join(' · ');
const linea = (fecha: string, clase: string, detalle: string): Linea => ({ fecha, clase, detalle });

/** El alta y la compra que la originó. */
function deLaEntrada({ ficha, compra }: KardexDelAnimal): Linea[] {
  const alta = linea(ficha.fechaDeAlta, 'Alta', NOMBRES_DE_ORIGEN[ficha.origen]);
  if (!compra) return [alta];
  const { numero, anioDeNumero, proveedor, fecha } = compra.compra;
  const detalle = unir(
    `N.º ${numeroConAnio(numero, anioDeNumero, '/')} a ${proveedor}`,
    `${compra.documentos.length} documento(s)`,
  );
  return [alta, linea(fecha, 'Compra', detalle)];
}

/** Lo que cambió en el animal con el tiempo: categoría, ubicación, propiedad, fierro e identificación. */
function deLosCambios({ ficha }: KardexDelAnimal): Linea[] {
  return [
    ...ficha.categorias.map((c) =>
      linea(c.desde, 'Categoría', unir(categoriaLegible(c.categoria), NOMBRES_DE_PROPOSITO[c.proposito])),
    ),
    ...ficha.ubicaciones.map((u) => linea(u.desde, 'Ubicación', unir(u.localidadNombre, u.parcelaNombre))),
    ...ficha.propiedades.map((p) => linea(p.desde, 'Propiedad', unir(nombreDePropiedad(p.propiedad), p.propietario))),
    ...ficha.fierros.map((f) => linea(f.fecha, 'Fierro', f.fierroNombre ?? f.fierroAjeno ?? '')),
    ...ficha.cambiosDeIdentificacion.map((c) =>
      linea(
        c.fecha,
        'Identificación',
        `${c.campo === 'arete' ? 'Arete' : 'DIIO'}: ${c.anterior ?? '—'} a ${c.nuevo ?? '—'}`,
      ),
    ),
  ];
}

const delTrabajo = ({ pesajes, sanidad }: KardexDelAnimal, peso: UnidadDePeso): Linea[] => [
  ...pesajes.map((p) => linea(p.fecha, 'Pesaje', `${pesoParaMostrar(Number(p.pesoKg), peso)} ${peso}`)),
  ...sanidad.map((s) =>
    linea(s.fecha, 'Sanidad', unir(s.productoNombre, s.motivo, s.estado === 'anulada' && 'anulada')),
  ),
];

const deLaReproduccion = ({ reproduccion }: KardexDelAnimal): Linea[] => [
  ...reproduccion.servicios.map((s) => linea(s.fecha, 'Servicio', NOMBRES_DE_TIPO_DE_SERVICIO[s.tipo])),
  ...reproduccion.diagnosticos.map((d) => linea(d.fecha, 'Diagnóstico', NOMBRES_DE_RESULTADO[d.resultado])),
  ...reproduccion.partos.map((p) =>
    linea(
      p.fecha,
      'Parto',
      unir(NOMBRES_DE_TIPO_DE_PARTO[p.tipo], `${p.criasVivas} vivas`, p.estado === 'anulado' && 'anulado'),
    ),
  ),
  ...reproduccion.lactancias.flatMap((l) => [
    linea(l.desde, 'Lactancia', 'Empezó'),
    ...(l.hasta ? [linea(l.hasta, 'Lactancia', 'Terminó')] : []),
  ]),
];

const deLasBajas = ({ bajas }: KardexDelAnimal): Linea[] =>
  bajas.map((b) =>
    linea(
      b.fecha,
      'Baja',
      unir(
        NOMBRES_DE_TIPO_DE_BAJA[b.tipo],
        b.causa && NOMBRES_DE_CAUSA[b.causa],
        NOMBRES_DE_SOPORTE[b.soporte],
        b.estado === 'anulado' && 'anulada',
      ),
    ),
  );

/** Todas las líneas de la vida del animal, de la más antigua a la más reciente; el mismo día conserva su orden. */
export function lineasDelKardex(datos: KardexDelAnimal, peso: UnidadDePeso): Linea[] {
  return [
    ...[...deLaEntrada(datos), ...deLosCambios(datos), ...delTrabajo(datos, peso)],
    ...[...deLaReproduccion(datos), ...deLasBajas(datos)],
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

const filaDeLinea = (l: Linea): FilaDeVista => fila({ fecha: l.fecha, clase: l.clase, detalle: l.detalle });

/** «Kárdex del animal» (§13): de su alta a su baja, con lo que el operador tiene permiso de ver. */
export function vistaDelKardex(datos: KardexDelAnimal, peso: UnidadDePeso): VistaDeReporte {
  const sin = datos.seccionesSinPermiso.map((s) => SECCIONES[s]);
  return {
    avisos: sin.length ? [`No se muestran ${sin.join(', ')}: le falta el permiso para verlos.`] : [],
    cifras: [],
    secciones: [
      {
        titulo: null,
        columnas: [col('fecha', 'Fecha', 'fecha'), col('clase', 'Clase'), col('detalle', 'Detalle')],
        filas: lineasDelKardex(datos, peso).map(filaDeLinea),
        vacio: 'El animal no tiene historia registrada.',
      },
    ],
  };
}
